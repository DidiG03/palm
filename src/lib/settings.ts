import {
  DEFAULT_BINDINGS,
  isMediaTarget,
  sanitizeBindings,
  type ActionId,
  type GestureId,
  type MediaTarget,
} from "./catalog";

export type Settings = {
  live: boolean;
  sound: boolean;
  media: MediaTarget;
  bindings: Record<GestureId, ActionId>;
};

export function defaultSettings(): Settings {
  return {
    live: false,
    sound: true,
    media: "music",
    bindings: { ...DEFAULT_BINDINGS },
  };
}

export function sanitizeSettings(value: unknown): Settings {
  const base = defaultSettings();
  if (!value || typeof value !== "object") {
    return base;
  }
  const record = value as Record<string, unknown>;
  return {
    live: typeof record.live === "boolean" ? record.live : base.live,
    sound: typeof record.sound === "boolean" ? record.sound : base.sound,
    media: isMediaTarget(record.media) ? record.media : base.media,
    bindings: sanitizeBindings(record.bindings),
  };
}
