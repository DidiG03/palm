import { parsePerformBody, readLimitedJson, rejectCrossSite } from "@/lib/guard";
import { clientKey, createLimiter } from "@/lib/rate-limit";
import { runAction } from "@/lib/run-action";

const allow = createLimiter(8, 2000);

function json(body: unknown, status = 200): Response {
  return Response.json(body, {
    status,
    headers: { "cache-control": "no-store" },
  });
}

export async function GET(request: Request) {
  // Reading the request keeps this from being frozen at build time,
  // so a Mac running Palm reports itself as a Mac.
  request.headers.get("sec-fetch-site");
  return json({ mac: process.platform === "darwin" });
}

export async function POST(request: Request) {
  const refused = rejectCrossSite(request);
  if (refused) {
    return refused;
  }

  let parsed: ReturnType<typeof parsePerformBody>;
  try {
    parsed = parsePerformBody(await readLimitedJson(request));
  } catch {
    return json({ ok: false, message: "Palm couldn't read that request." }, 400);
  }
  if (!parsed) {
    return json({ ok: false, message: "That action isn't one Palm knows." }, 400);
  }

  if (!allow(clientKey(request))) {
    return json(
      { ok: false, action: parsed.action, message: "Palm is pausing so poses don't pile up. Hold still for a second." },
      429,
    );
  }

  const result = await runAction(parsed.action, parsed.media);
  return json(result, result.ok ? 200 : 500);
}
