import { isActionId, isMediaTarget, type ActionId, type MediaTarget } from "./catalog";

/**
 * Refuse a state-changing request from another site.
 * A missing Sec-Fetch-Site header is allowed when Origin is present, because older clients omit it.
 * A missing header with no Origin is refused.
 */
export function rejectCrossSite(request: Request): Response | null {
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") {
    return Response.json(
      { ok: false, message: "Palm refused a request from another site." },
      { status: 403, headers: { "cache-control": "no-store" } },
    );
  }
  if (!site) {
    const origin = request.headers.get("origin");
    if (!origin || origin === "null") {
      return Response.json(
        { ok: false, message: "Palm refused a request with no origin." },
        { status: 403, headers: { "cache-control": "no-store" } },
      );
    }
  }
  return null;
}

export function parsePerformBody(value: unknown): { action: ActionId; media: MediaTarget } | null {
  if (!value || typeof value !== "object") {
    return null;
  }
  const record = value as { action?: unknown; media?: unknown };
  if (!isActionId(record.action)) {
    return null;
  }
  if (record.media == null) {
    return { action: record.action, media: "music" };
  }
  if (!isMediaTarget(record.media)) {
    return null;
  }
  return { action: record.action, media: record.media };
}

export async function readLimitedJson(request: Request): Promise<unknown> {
  const claimed = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(claimed) && claimed > 2000) {
    throw new Error("large");
  }
  const text = await request.text();
  if (text.length > 2000) {
    throw new Error("large");
  }
  return JSON.parse(text) as unknown;
}
