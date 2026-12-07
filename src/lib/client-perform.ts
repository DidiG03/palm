import { BRIDGE_URL } from "./bridge";
import type { ActionId, MediaTarget } from "./catalog";
import { isPerformResult, type PerformResult } from "./perform-result";

export type PerformLink = "mac" | "paired" | "preview";

async function readResult(response: Response): Promise<PerformResult> {
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    return { ok: false, simulated: false, message: "Palm got an unreadable reply." };
  }
  if (!isPerformResult(body)) {
    return { ok: false, simulated: false, message: "Palm got an unexpected reply." };
  }
  if (!response.ok) {
    return { ...body, ok: false };
  }
  return body;
}

export async function requestPerform(input: {
  action: ActionId;
  media: MediaTarget;
  link: PerformLink;
  bridgeCode: string;
}): Promise<PerformResult> {
  const payload = JSON.stringify({ action: input.action, media: input.media });

  try {
    if (input.link === "paired") {
      const code = input.bridgeCode.trim().toUpperCase();
      if (code.length < 6) {
        return { ok: false, simulated: false, message: "Enter the pairing code from the bridge first." };
      }
      const response = await fetch(`${BRIDGE_URL}/perform`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-palm-code": code,
        },
        body: payload,
      });
      return readResult(response);
    }

    const response = await fetch("/api/perform", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: payload,
    });
    return readResult(response);
  } catch {
    return {
      ok: false,
      simulated: false,
      message:
        input.link === "paired"
          ? "The Mac bridge isn't reachable. Leave npm run bridge running, then pair again."
          : "Palm couldn't reach the action service.",
    };
  }
}
