import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { BlobPreconditionFailedError, get, put } from "@vercel/blob";
import PlateEngine from "./the-call-engine.cjs";

type Body = Record<string, unknown>;
type Grade = ReturnType<PlateEngine["grade"]>;
type Entry = Grade & { id: string; name: string };
type Saved = Entry | Pick<Entry, "id" | "points" | "accuracy">;
type Pool = {
  histogram: Record<string, number>;
  recent: Record<string, [expires: number, points: number]>;
};
type Receipt = { token: string; expires: number; points: number };
type Local = { key: Buffer; boards: Map<string, Saved[]>; pool?: Pool };

const idPattern = /^[a-f0-9]{32}$/;
const ttl = 24 * 60 * 60 * 1000;
const deployed = process.env.VERCEL === "1" && process.env.NODE_ENV === "production"
  && process.env.VERCEL_ENV !== "development";

// Keep local Next servers and tests independent of any linked Vercel project.
const dev = globalThis as typeof globalThis & { theCallLocal?: Local };
const local: Local | null = deployed ? null : (dev.theCallLocal ??= { key: randomBytes(32), boards: new Map() });

export class RequestError extends Error {}

function digest(value: string) {
  const key = local?.key ?? process.env.SESSION_SECRET;
  if (!key) throw new Error("Missing scoreboard signing key");
  return createHmac("sha256", key).update("the-call/v1/" + value).digest("base64url");
}

function begin(player: string, seed: unknown) {
  if (typeof seed !== "number" || !Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) {
    throw new RequestError("Start a new inning to get a valid game seed.");
  }
  // Bind to the browser, but leave the destination board open for sharing.
  const payload = Date.now() + "." + seed;
  return { ticket: payload + "." + digest("run/" + player + "/" + payload) };
}

function verifyTicket(player: string, ticket: unknown) {
  const match = typeof ticket === "string" && /^(\d{13})\.(\d{1,10})\.([A-Za-z0-9_-]{43})$/.exec(ticket);
  if (!match) return;
  const [, timestamp, seed, signature] = match;
  const expected = digest("run/" + player + "/" + timestamp + "." + seed);
  if (!timingSafeEqual(Buffer.from(expected), Buffer.from(signature))) return;
  // A receipt identifies only one signed start, across all boards. Do not
  // retain the ticket, player ID, board ID, name, seed or calls in the pool.
  return { seed: Number(seed), started: Number(timestamp), token: digest("inning/" + ticket).slice(0, 22) };
}

function replay(ticket: ReturnType<typeof verifyTicket>, calls: unknown): Grade {
  const invalid = "Could not verify this inning. Start a new one to post a score.";
  if (!ticket) throw new RequestError(invalid);
  const elapsed = Date.now() - ticket.started;
  if (elapsed >= ttl) throw new RequestError("This inning has expired. Play again to post a score.");
  // Three outs need at least nine taken pitches. A pair of six-pitch walks
  // is the longest path to an out, since it triggers the next hitter's flyout.
  if (!Array.isArray(calls) || calls.length < 9 || calls.length > 36) throw new RequestError(invalid);
  const game = new PlateEngine(ticket.seed);
  for (const ms of calls) {
    if (ms !== null && (typeof ms !== "number" || !(ms >= 0 && ms < 2000))) throw new RequestError(invalid);
    if (!game.nextPitch()) throw new RequestError(invalid);
    game.call(ms !== null, ms ?? 2000);
  }
  if (!game.state.done) throw new RequestError(invalid);
  if (elapsed < 3000 * calls.length) throw new RequestError("This inning finished too quickly. Try again shortly.");
  const { points, accuracy, correct, total, letter } = game.grade();
  return { points, accuracy, correct, total, letter };
}

function displayName(value: unknown) {
  const message = "Use 1–16 letters, numbers, spaces, periods, underscores, hyphens or apostrophes.";
  if (typeof value !== "string" || /[\p{C}\p{Zl}\p{Zp}]/u.test(value)) throw new RequestError(message);
  const name = value.normalize("NFC").replace(/\p{Zs}+/gu, " ").trim();
  if (!/^[\p{L}\p{N} ._'’-]{1,16}$/u.test(name)) throw new RequestError(message);
  return name;
}

function compare(a: Saved, b: Saved) {
  return b.points - a.points || b.accuracy - a.accuracy;
}

function merge(rows: Saved[], entry: Entry) {
  const old = rows.find(row => row.id === entry.id);
  if (old && compare(old, entry) <= 0) return rows;
  // Stable sort keeps the order in which tied scores were achieved.
  const ranked = [...rows.filter(row => row.id !== entry.id), entry].sort(compare);
  // A player outside the top 100 can only enter it by posting a new best,
  // which supplies a fresh name and grade. Retain just the ranking data.
  return ranked.map((row, index) => index < 100 || !("name" in row) ? row :
    { id: row.id, points: row.points, accuracy: row.accuracy });
}

function comparison(rows: Saved[], id: string, points: number) {
  // Board order is descending. Ties here depend only on points, even when
  // the displayed standings break the tie by accuracy.
  const peers = rows.filter(row => row.id !== id);
  const others = peers.length;
  let below = 0, equal = 0;
  for (const row of peers) {
    if (row.points < points) below++;
    else if (row.points === points) equal++;
  }
  const median = others ? (peers[Math.floor((others - 1) / 2)].points +
    peers[Math.floor(others / 2)].points) / 2 : null;
  return { others, below, equal, median, top: peers[0]?.points ?? null };
}

// Conditional writes apply to both the named boards and the anonymous pool.
// Re-run the complete mutation after a race so retries also re-check receipts.
async function updateBlob<T>(path: string, load: (data: unknown) => T | Promise<T>, update?: (data: T) => T) {
  for (let attempt = 0; attempt < 6; attempt++) {
    const current = await get(path, { access: "private", useCache: false });
    if (current && (current.statusCode !== 200 || !current.blob.etag)) {
      throw new Error("Unexpected leaderboard version");
    }
    const data = await load(current ? await new Response(current.stream).json() : undefined);
    if (!update) return data;
    const next = update(data);
    if (data === next) return data;
    try {
      await put(path, JSON.stringify(next), {
        access: "private", contentType: "application/json", cacheControlMaxAge: 60,
        addRandomSuffix: false,
        ...(current ? { ifMatch: current.blob.etag } : { allowOverwrite: false })
      });
      return next;
    } catch (error) {
      // A simultaneous create can return a generic "already exists" error.
      // Read the winning version and merge again. Never overwrite blindly.
      const conflict = error instanceof BlobPreconditionFailedError || (!current && attempt === 0);
      if (!conflict || attempt === 5) throw error;
      await delay((30 + 50 * Math.random()) * 2 ** attempt);
    }
  }
  throw new Error("Leaderboard busy");
}

async function scoreboard(board: string, entry?: Entry): Promise<Saved[]> {
  if (local) {
    const rows = local.boards.get(board) ?? [];
    if (!entry) return rows;
    const next = merge(rows, entry);
    local.boards.set(board, next);
    return next;
  }
  return updateBlob<Saved[]>("the-call/v1/" + board + ".json", (rows = []) => {
    if (!Array.isArray(rows)) throw new Error("Invalid leaderboard");
    return rows;
  }, entry && (rows => merge(rows, entry)));
}

function initialPool(rows: Saved[]): Pool {
  // The only known historical innings are the existing public board entries.
  // Import just their scores once. A read-only preview never writes this file.
  const histogram: Pool["histogram"] = {};
  for (const { points } of rows) histogram[points] = (histogram[points] ?? 0) + 1;
  return { histogram, recent: {} };
}

function record(pool: Pool, { token, expires, points }: Receipt): Pool {
  const now = Date.now();
  if (expires <= now) throw new RequestError("This inning has expired. Play again to post a score.");
  const existing = pool.recent[token];
  if (existing) {
    if (existing[1] !== points) throw new RequestError("This inning already has a different score.");
    return pool;
  }
  // The histogram persists. Receipts are valid for the ticket's 24-hour
  // lifetime and are pruned on the first new inning after expiration.
  const recent: Pool["recent"] = {};
  for (const [key, value] of Object.entries(pool.recent)) {
    if (value[0] > now) recent[key] = value;
  }
  recent[token] = [expires, points];
  return { histogram: { ...pool.histogram, [points]: (pool.histogram[points] ?? 0) + 1 }, recent };
}

async function inningPool(receipt?: Receipt, publicRows?: Promise<Saved[]>): Promise<Pool> {
  if (local) {
    const pool = local.pool ?? initialPool(local.boards.get("public") ?? []);
    if (!receipt) return pool;
    local.pool = record(pool, receipt);
    return local.pool;
  }
  return updateBlob<Pool>("the-call/v2/innings.json", async data => {
    if (data === undefined) return initialPool(await (publicRows ?? scoreboard("public")));
    if (!data || typeof data !== "object" || !("histogram" in data) || !("recent" in data) ||
      !data.histogram || typeof data.histogram !== "object" || Array.isArray(data.histogram) ||
      !data.recent || typeof data.recent !== "object" || Array.isArray(data.recent)) {
      throw new Error("Invalid inning pool");
    }
    return data as Pool;
  }, receipt && (pool => record(pool, receipt)));
}

function poolComparison(pool: Pool, points: number, token?: string) {
  // Exclude only the current inning. Previous innings in the same browser
  // and the player's other scores count like every other completed game.
  const receipt = token && pool.recent[token];
  const own = receipt && receipt[0] > Date.now() ? receipt[1] : undefined;
  const bins = Object.entries(pool.histogram)
    .map(([key, count]) => ({ score: Number(key), count: count - Number(Number(key) === own) }))
    .filter(bin => bin.count > 0)
    .sort((a, b) => a.score - b.score);
  let others = 0, below = 0, equal = 0;
  for (const bin of bins) {
    others += bin.count;
    if (bin.score < points) below += bin.count;
    else if (bin.score === points) equal += bin.count;
  }
  // Weighted order statistics, without allocating an array of all innings.
  function at(index: number) {
    for (const bin of bins) {
      if (index < bin.count) return bin.score;
      index -= bin.count;
    }
    throw new Error("Invalid inning count");
  }
  const median = others ? (at(Math.floor((others - 1) / 2)) + at(Math.floor(others / 2))) / 2 : null;
  return { others, below, equal, median, top: bins[bins.length - 1]?.score ?? null };
}

export async function handleScore(body: Body) {
  const { player, board, action } = body;
  if (typeof player !== "string" || !idPattern.test(player)) {
    throw new RequestError("Refresh the game to reconnect this browser.");
  }
  if (action === "begin") return begin(player, body.seed);
  if (action !== "list" && action !== "submit" && action !== "finish") {
    throw new RequestError("Unknown leaderboard action.");
  }
  if (typeof board !== "string" || (board !== "public" && !idPattern.test(board))) {
    throw new RequestError("This leaderboard link is invalid.");
  }
  const id = digest("board/" + board + "/" + player);
  const usePool = action === "finish" || body.pool === true;
  const ticket = action !== "list" || usePool ? verifyTicket(player, body.ticket) : undefined;
  const grade = action !== "list" ? replay(ticket, body.calls) : undefined;
  const entry = action === "submit" && grade ? { id, name: displayName(body.name), ...grade } : undefined;
  const points = grade ? grade.points : body.score;
  if (points !== undefined && (typeof points !== "number" || !Number.isInteger(points) || Math.abs(points) > 9000)) {
    throw new RequestError("Use a whole score between −9,000 and 9,000.");
  }
  const receipt = usePool && grade && ticket
    ? { token: ticket.token, expires: ticket.started + ttl, points: grade.points }
    : undefined;
  // Commit the anonymous score before a named submission to avoid seeding
  // the first public post twice. Otherwise, overlap the two independent reads.
  const named = entry ? undefined : scoreboard(board);
  const pooled = usePool && points !== undefined
    ? inningPool(receipt, board === "public" ? named : undefined)
    : undefined;
  const [pool, rows] = await Promise.all([pooled, named]);
  const scores = rows ?? await scoreboard(board, entry);
  const leaders = scores.slice(0, 100).filter((row): row is Entry => "name" in row);
  return {
    ...(points === undefined ? {} : {
      comparison: pool ? poolComparison(pool, points, ticket?.token) : comparison(scores, id, points)
    }),
    rows: leaders.map(({ id: owner, name, points, accuracy, correct, total, letter }) => ({
      name, points, accuracy, correct, total, letter, me: owner === id
    }))
  };
}
