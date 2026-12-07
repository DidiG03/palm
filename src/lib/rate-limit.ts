/** A small in-memory window. Keys are caller labels, not stored beyond the window. */
export function createLimiter(max: number, windowMs: number) {
  const buckets = new Map<string, number[]>();

  return (key: string, now = Date.now()) => {
    if (!buckets.has(key) && buckets.size > 1000) {
      const first = buckets.keys().next().value;
      if (typeof first === "string") {
        buckets.delete(first);
      }
    }
    const fresh = (buckets.get(key) ?? []).filter((time) => now - time <= windowMs);
    if (fresh.length >= max) {
      buckets.set(key, fresh);
      return false;
    }
    fresh.push(now);
    buckets.set(key, fresh);
    return true;
  };
}

export function clientKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const hop = forwarded.split(",")[0]?.trim() ?? "";
    if (hop) {
      return hop.slice(0, 64);
    }
  }
  return "local";
}
