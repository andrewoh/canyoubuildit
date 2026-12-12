import { handleScore, RequestError } from "../../../lib/the-call";

export const runtime = "nodejs";
const limit = 4096;

function reply(data: object, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request) {
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return reply({ error: "Send the score as JSON." }, 415);
  }
  const tooLarge = () => reply({ error: "This score request is too large." }, 413);
  if (Number(request.headers.get("content-length")) > limit) return tooLarge();
  let body: unknown;
  try {
    const reader = request.body?.getReader();
    if (!reader) throw new Error();
    const bytes = new Uint8Array(limit);
    let size = 0;
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      if (size + value.length > limit) {
        void reader.cancel().catch(() => {});
        return tooLarge();
      }
      bytes.set(value, size);
      size += value.length;
    }
    body = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(0, size)));
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error();
  } catch {
    return reply({ error: "Check the score request and try again." }, 400);
  }
  try {
    return reply(await handleScore(body as Record<string, unknown>));
  } catch (error) {
    if (error instanceof RequestError) return reply({ error: error.message }, 400);
    return reply({ error: "The leaderboard is temporarily unavailable. Try again soon." }, 503);
  }
}
