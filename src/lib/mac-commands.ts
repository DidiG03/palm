import os from "node:os";
import path from "node:path";

import type { ActionId, MediaTarget } from "./catalog";

/**
 * Every Mac command Palm can run.
 * Scripts are fixed strings chosen from the action id. Request text is never copied into them.
 */
export type Command =
  | {
      kind: "osascript";
      script: string;
      preview: string;
      finish: (stdout: string) => string;
    }
  | {
      kind: "screencapture";
      file: string;
      preview: string;
      summary: string;
    }
  | {
      kind: "noop";
      preview: string;
      summary: string;
    };

const VOLUME_UP = `set v to output volume of (get volume settings)
if v is missing value then set v to 50
set nextV to v + 6
if nextV > 100 then set nextV to 100
set volume output volume nextV
return nextV as text`;

const VOLUME_DOWN = `set v to output volume of (get volume settings)
if v is missing value then set v to 50
set nextV to v - 6
if nextV < 0 then set nextV to 0
set volume output volume nextV
return nextV as text`;

const MUTE = `set isMuted to output muted of (get volume settings)
if isMuted is true then
  set volume without output muted
  return "unmuted"
else
  set volume with output muted
  return "muted"
end if`;

const PLAYER = {
  music: "Music",
  spotify: "Spotify",
} as const;

function playerLine(media: MediaTarget, command: "playpause" | "next track" | "previous track"): string {
  return `tell application "${PLAYER[media]}" to ${command}`;
}

function playerName(media: MediaTarget): string {
  return PLAYER[media];
}

function volumeFinish(stdout: string): string {
  const level = Number.parseInt(stdout, 10);
  if (Number.isFinite(level)) {
    return `Volume is ${level}.`;
  }
  return "Volume changed.";
}

function muteFinish(stdout: string): string {
  if (stdout.includes("unmuted")) {
    return "Sound is back on.";
  }
  if (stdout.includes("muted")) {
    return "Muted.";
  }
  return "Toggled mute.";
}

function screenshotFile(now = new Date()): string {
  const stamp = now.toISOString().slice(0, 19).replace(/[:T]/g, "-");
  const base = `Palm-${stamp}.png`;
  if (!/^Palm-\d{4}-\d{2}-\d{2}-\d{2}-\d{2}-\d{2}\.png$/.test(base)) {
    throw new Error("Refusing to build a screenshot path.");
  }
  return path.join(os.homedir(), "Desktop", base);
}

export function resolveCommand(action: ActionId, media: MediaTarget): Command {
  switch (action) {
    case "volume_up":
      return {
        kind: "osascript",
        script: VOLUME_UP,
        preview: "Turns the volume up.",
        finish: volumeFinish,
      };
    case "volume_down":
      return {
        kind: "osascript",
        script: VOLUME_DOWN,
        preview: "Turns the volume down.",
        finish: volumeFinish,
      };
    case "mute_toggle":
      return {
        kind: "osascript",
        script: MUTE,
        preview: "Mutes or unmutes.",
        finish: muteFinish,
      };
    case "play_pause":
      return {
        kind: "osascript",
        script: playerLine(media, "playpause"),
        preview: `Plays or pauses ${playerName(media)}.`,
        finish: () => `Toggled ${playerName(media)}.`,
      };
    case "next_track":
      return {
        kind: "osascript",
        script: playerLine(media, "next track"),
        preview: `Skips to the next track in ${playerName(media)}.`,
        finish: () => `Skipped ahead in ${playerName(media)}.`,
      };
    case "previous_track":
      return {
        kind: "osascript",
        script: playerLine(media, "previous track"),
        preview: `Goes back a track in ${playerName(media)}.`,
        finish: () => `Went back a track in ${playerName(media)}.`,
      };
    case "screenshot": {
      const file = screenshotFile();
      return {
        kind: "screencapture",
        file,
        preview: "Saves a screenshot on the Desktop.",
        summary: "Saved a screenshot on the Desktop.",
      };
    }
    case "mission_control":
      return {
        kind: "osascript",
        script: 'tell application "System Events" to key code 126 using control down',
        preview: "Opens Mission Control.",
        finish: () => "Opened Mission Control.",
      };
    case "show_desktop":
      return {
        kind: "osascript",
        script: 'tell application "System Events" to key code 103',
        preview: "Shows the desktop.",
        finish: () => "Sent the show-desktop key.",
      };
    case "lock_screen":
      return {
        kind: "osascript",
        script: 'tell application "System Events" to keystroke "q" using {control down, command down}',
        preview: "Locks the screen.",
        finish: () => "Locked the screen.",
      };
    case "none":
      return {
        kind: "noop",
        preview: "Does nothing.",
        summary: "Nothing to do.",
      };
    default: {
      const unreachable: never = action;
      throw new Error(`Unknown action: ${unreachable}`);
    }
  }
}
