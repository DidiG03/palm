export type PerformResult = {
  ok: boolean;
  action?: string;
  simulated?: boolean;
  message: string;
};

export function isPerformResult(value: unknown): value is PerformResult {
  if (!value || typeof value !== "object") {
    return false;
  }
  const record = value as { ok?: unknown; message?: unknown };
  return typeof record.ok === "boolean" && typeof record.message === "string";
}
