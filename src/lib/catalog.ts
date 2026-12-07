export const GESTURE_IDS = [
  "thumbs_up",
  "thumbs_down",
  "fist",
  "open_palm",
  "peace",
  "point",
  "ok",
  "three",
] as const;

export type GestureId = (typeof GESTURE_IDS)[number];

export const ACTION_IDS = [
  "volume_up",
  "volume_down",
  "mute_toggle",
  "play_pause",
  "next_track",
  "previous_track",
  "screenshot",
  "mission_control",
  "show_desktop",
  "lock_screen",
  "none",
] as const;

export type ActionId = (typeof ACTION_IDS)[number];

export type MediaTarget = "music" | "spotify";

export type Gesture = {
  id: GestureId;
  name: string;
  short: string;
  how: string;
  holdMs: number;
};

export type Action = {
  id: ActionId;
  name: string;
  blurb: string;
  /** Extra time on top of the pose hold, so riskier actions are harder to trip. */
  armMs: number;
  /** While the pose stays up, repeat the action on this interval. */
  repeatMs: number | null;
};

export const GESTURES: readonly Gesture[] = [
  {
    id: "thumbs_up",
    name: "Thumbs up",
    short: "Up",
    how: "Thumb straight up, other fingers curled in.",
    holdMs: 240,
  },
  {
    id: "thumbs_down",
    name: "Thumbs down",
    short: "Down",
    how: "Thumb straight down, other fingers curled in.",
    holdMs: 240,
  },
  {
    id: "fist",
    name: "Fist",
    short: "Fist",
    how: "Curl every finger, thumb across the palm.",
    holdMs: 420,
  },
  {
    id: "open_palm",
    name: "Open palm",
    short: "Palm",
    how: "Hold the hand open, four fingers up.",
    holdMs: 460,
  },
  {
    id: "peace",
    name: "Peace",
    short: "Peace",
    how: "Index and middle fingers up, the others curled.",
    holdMs: 420,
  },
  {
    id: "point",
    name: "Point",
    short: "Point",
    how: "Only the index finger up.",
    holdMs: 420,
  },
  {
    id: "ok",
    name: "OK sign",
    short: "OK",
    how: "Touch thumb to index. Keep the other three fingers up.",
    holdMs: 480,
  },
  {
    id: "three",
    name: "Three fingers",
    short: "Three",
    how: "Index, middle, and ring up. Pinky down.",
    holdMs: 460,
  },
];

export const ACTIONS: readonly Action[] = [
  {
    id: "volume_up",
    name: "Volume up",
    blurb: "Raises the Mac volume one step, and keeps going while you hold the pose.",
    armMs: 0,
    repeatMs: 650,
  },
  {
    id: "volume_down",
    name: "Volume down",
    blurb: "Lowers the Mac volume one step, and keeps going while you hold the pose.",
    armMs: 0,
    repeatMs: 650,
  },
  {
    id: "mute_toggle",
    name: "Mute",
    blurb: "Mutes the speakers, or turns the sound back on.",
    armMs: 0,
    repeatMs: null,
  },
  {
    id: "play_pause",
    name: "Play or pause",
    blurb: "Toggles Music or Spotify, whichever you pick below.",
    armMs: 0,
    repeatMs: null,
  },
  {
    id: "next_track",
    name: "Next track",
    blurb: "Skips to the next track.",
    armMs: 0,
    repeatMs: null,
  },
  {
    id: "previous_track",
    name: "Previous track",
    blurb: "Goes back a track.",
    armMs: 0,
    repeatMs: null,
  },
  {
    id: "screenshot",
    name: "Screenshot",
    blurb: "Saves a picture of the screen on the Desktop.",
    armMs: 220,
    repeatMs: null,
  },
  {
    id: "mission_control",
    name: "Mission Control",
    blurb: "Shows every window.",
    armMs: 140,
    repeatMs: null,
  },
  {
    id: "show_desktop",
    name: "Show desktop",
    blurb: "Presses F11, the usual show-desktop key.",
    armMs: 140,
    repeatMs: null,
  },
  {
    id: "lock_screen",
    name: "Lock screen",
    blurb: "Locks this Mac. The pose has to be held a little longer.",
    armMs: 900,
    repeatMs: null,
  },
  {
    id: "none",
    name: "Do nothing",
    blurb: "Palm recognizes the pose and leaves the Mac alone.",
    armMs: 0,
    repeatMs: null,
  },
];

export const DEFAULT_BINDINGS: Record<GestureId, ActionId> = {
  thumbs_up: "volume_up",
  thumbs_down: "volume_down",
  fist: "mute_toggle",
  open_palm: "play_pause",
  peace: "next_track",
  point: "previous_track",
  ok: "screenshot",
  three: "mission_control",
};

export function isGestureId(value: unknown): value is GestureId {
  return typeof value === "string" && (GESTURE_IDS as readonly string[]).includes(value);
}

export function isActionId(value: unknown): value is ActionId {
  return typeof value === "string" && (ACTION_IDS as readonly string[]).includes(value);
}

export function isMediaTarget(value: unknown): value is MediaTarget {
  return value === "music" || value === "spotify";
}

export function getGesture(id: GestureId): Gesture {
  const found = GESTURES.find((gesture) => gesture.id === id);
  if (!found) {
    throw new Error(`Unknown pose: ${id}`);
  }
  return found;
}

export function getAction(id: ActionId): Action {
  const found = ACTIONS.find((action) => action.id === id);
  if (!found) {
    throw new Error(`Unknown action: ${id}`);
  }
  return found;
}

export function describeBinding(
  bindings: Record<GestureId, ActionId>,
  gesture: GestureId,
): { action: ActionId; holdMs: number; repeatMs: number | null } {
  const pose = getGesture(gesture);
  const action = getAction(bindings[gesture] ?? "none");
  return {
    action: action.id,
    holdMs: pose.holdMs + action.armMs,
    repeatMs: action.repeatMs,
  };
}

export function sanitizeBindings(value: unknown): Record<GestureId, ActionId> {
  const next = { ...DEFAULT_BINDINGS };
  if (!value || typeof value !== "object") {
    return next;
  }
  const record = value as Record<string, unknown>;
  for (const id of GESTURE_IDS) {
    const action = record[id];
    if (isActionId(action)) {
      next[id] = action;
    }
  }
  return next;
}
