import { execFile } from "node:child_process";
import { promisify } from "node:util";

import type { ActionId, MediaTarget } from "./catalog";
import { resolveCommand } from "./mac-commands";
import type { PerformResult } from "./perform-result";

const execFileAsync = promisify(execFile);

/** Turn a system error into a fixed sentence. The original text is not returned. */
export function explainFailure(stderr: string): string {
  const text = stderr.toLowerCase();
  if (
    text.includes("not allowed") ||
    text.includes("1002") ||
    text.includes("assistive") ||
    text.includes("-25211")
  ) {
    return "macOS blocked this. Allow node, or the terminal running Palm, under System Settings → Privacy & Security → Accessibility.";
  }
  if (text.includes("screen") && (text.includes("record") || text.includes("could not create image"))) {
    return "macOS blocked the screenshot. Allow screen recording for the terminal running Palm.";
  }
  if (text.includes("not authorized") || text.includes("-1743") || text.includes("appleevent")) {
    return "macOS blocked controlling that app. Approve the automation prompt, or allow node under Privacy & Security → Automation.";
  }
  if (
    text.includes("-600") ||
    text.includes("can't get application") ||
    text.includes("not running")
  ) {
    return "That player didn't respond. Open Music or Spotify, and pick the same one in Palm.";
  }
  return "The Mac didn't complete that. Hold the pose once more.";
}

function errorText(error: unknown): { code: string; stderr: string } {
  if (!error || typeof error !== "object") {
    return { code: "", stderr: "" };
  }
  const record = error as { code?: unknown; stderr?: unknown; message?: unknown };
  const code = typeof record.code === "string" ? record.code : "";
  let stderr = "";
  if (typeof record.stderr === "string") {
    stderr = record.stderr;
  } else if (record.stderr && typeof record.stderr === "object" && "toString" in record.stderr) {
    stderr = String(record.stderr);
  } else if (typeof record.message === "string") {
    stderr = record.message;
  }
  return { code, stderr };
}

export async function runAction(action: ActionId, media: MediaTarget): Promise<PerformResult> {
  const command = resolveCommand(action, media);

  if (command.kind === "noop") {
    return {
      ok: true,
      action,
      simulated: false,
      message: command.summary,
    };
  }

  if (process.platform !== "darwin") {
    return {
      ok: true,
      action,
      simulated: true,
      message: command.preview,
    };
  }

  try {
    if (command.kind === "osascript") {
      const { stdout } = await execFileAsync("osascript", ["-e", command.script], {
        timeout: 8000,
        maxBuffer: 64 * 1024,
      });
      return {
        ok: true,
        action,
        simulated: false,
        message: command.finish(stdout.trim()),
      };
    }

    await execFileAsync("screencapture", ["-x", command.file], {
      timeout: 8000,
      maxBuffer: 64 * 1024,
    });
    return {
      ok: true,
      action,
      simulated: false,
      message: command.summary,
    };
  } catch (error) {
    const { code, stderr } = errorText(error);
    console.error(`Palm action ${action} failed`, code || "error");
    if (code === "ETIMEDOUT") {
      return {
        ok: false,
        action,
        simulated: false,
        message: "The Mac took too long to answer. Try that pose again.",
      };
    }
    if (code === "ENOENT") {
      return {
        ok: false,
        action,
        simulated: false,
        message: "macOS couldn't find the tool for that action.",
      };
    }
    return {
      ok: false,
      action,
      simulated: false,
      message: explainFailure(stderr),
    };
  }
}
