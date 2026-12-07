import type { ActionId, MediaTarget } from "./catalog";
import { isPerformResult, type PerformResult } from "./perform-result";

export async function requestPerform(action: ActionId, media: MediaTarget): Promise<PerformResult> {
  const palm = window.palm;
  if (!palm) {
    return {
      ok: false,
      simulated: false,
      message: "Actions run in the Palm app. Start it with npm start, then hold the pose again.",
    };
  }
  try {
    const result = await palm.perform(action, media);
    if (!isPerformResult(result)) {
      return { ok: false, simulated: false, message: "Palm got an unexpected reply." };
    }
    return result;
  } catch {
    return { ok: false, simulated: false, message: "Palm couldn't run that action." };
  }
}

export async function requestPlatform(): Promise<{ mac: boolean; app: boolean }> {
  const palm = window.palm;
  if (!palm) {
    return { mac: false, app: false };
  }
  try {
    const info = await palm.platform();
    return { mac: info.mac === true, app: true };
  } catch {
    return { mac: false, app: true };
  }
}
