import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { BlobPreconditionFailedError, get, put } from "@vercel/blob";
import PlateEngine from "./the-call-engine.cjs";

type Body = Record<string, unknown>;
type Grade = ReturnType<PlateEngine["grade"]>;
type Entry = Grade & { id: string; name: string };
type Saved = Entry | Pick<Entry, "id" | "points" | "accuracy">;
type Local = { key: Buffer; boards: Map<string, Saved[]> };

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

function replay(player: string, ticket: unknown, calls: unknown): Grade {
  const match = typeof ticket === "string" && /^(\d{13})\.(\d{1,10})\.([A-Za-z0-9_-]{43})$/.exec(ticket);
  const invalid = "Could not verify this inning. Start a new one to post a score.";
  if (!match) throw new RequestError(invalid);
  const [, timestamp, seed, signature] = match;
  const expected = digest("run/" + player + "/" + timestamp + "." + seed);
  if (!timingSafeEqual(Buffer.from(expected), Buffer.from(signature))) throw new RequestError(invalid);
  const elapsed = Date.now() - Number(timestamp);
  if (elapsed >= ttl) throw new RequestError("This inning has expired. Play again to post a score.");
  // Three outs need at least nine taken pitches. A pair of six-pitch walks
  // is the longest path to an out, since it triggers the next hitter's flyout.
  if (!Array.isArray(calls) || calls.length < 9 || calls.length > 36) throw new RequestError(invalid);
  const game = new PlateEngine(Number(seed));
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

async function scoreboard(board: string, entry?: Entry): Promise<Saved[]> {
  if (local) {
    const rows = local.boards.get(board) ?? [];
    if (!entry) return rows;
    const next = merge(rows, entry);
    local.boards.set(board, next);
    return next;
  }
  const path = "the-call/v1/" + board + ".json";
  for (let attempt = 0; attempt < 6; attempt++) {
    const current = await get(path, { access: "private", useCache: false });
    if (current && (current.statusCode !== 200 || !current.blob.etag)) {
      throw new Error("Unexpected leaderboard version");
    }
    const rows: Saved[] = current ? await new Response(current.stream).json() : [];
    if (!Array.isArray(rows)) throw new Error("Invalid leaderboard");
    if (!entry) return rows;
    const next = merge(rows, entry);
    if (rows === next) return rows;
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

export async function handleScore(body: Body) {
  const { player, board, action } = body;
  if (typeof player !== "string" || !idPattern.test(player)) {
    throw new RequestError("Refresh the game to reconnect this browser.");
  }
  if (action === "begin") return begin(player, body.seed);
  if (action !== "list" && action !== "submit") throw new RequestError("Unknown leaderboard action.");
  if (typeof board !== "string" || (board !== "public" && !idPattern.test(board))) {
    throw new RequestError("This leaderboard link is invalid.");
  }
  const id = digest("board/" + board + "/" + player);
  const entry = action === "submit"
    ? { id, name: displayName(body.name), ...replay(player, body.ticket, body.calls) }
    : undefined;
  const points = entry ? entry.points : body.score;
  if (points !== undefined && (typeof points !== "number" || !Number.isInteger(points) || Math.abs(points) > 9000)) {
    throw new RequestError("Use a whole score between −9,000 and 9,000.");
  }
  const scores = await scoreboard(board, entry);
  const leaders = scores.slice(0, 100).filter((row): row is Entry => "name" in row);
  return {
    ...(points === undefined ? {} : { comparison: comparison(scores, id, points) }),
    rows: leaders.map(({ id: owner, name, points, accuracy, correct, total, letter }) => ({
      name, points, accuracy, correct, total, letter, me: owner === id
    }))
  };
}
