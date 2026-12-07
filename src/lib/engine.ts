import type { ActionId, GestureId } from "./catalog";

export type BindingSpec = {
  action: ActionId;
  holdMs: number;
  repeatMs: number | null;
};

export type EngineState = {
  candidate: GestureId | null;
  since: number;
  latched: GestureId | null;
  lastFire: number;
  nullSince: number | null;
};

export type EngineStep = {
  state: EngineState;
  fire: boolean;
  justLatched: boolean;
  active: GestureId | null;
  progress: number;
};

/** A hand that vanishes for less than this is treated as still there, so a flicker does not retrigger. */
export const RELEASE_MS = 200;

export function initialEngineState(): EngineState {
  return {
    candidate: null,
    since: 0,
    latched: null,
    lastFire: 0,
    nullSince: null,
  };
}

function pack(
  state: EngineState,
  fire: boolean,
  justLatched: boolean,
  active: GestureId | null,
  progress: number,
): EngineStep {
  return { state, fire, justLatched, active, progress };
}

function holdProgress(state: EngineState, now: number, describe: (gesture: GestureId) => BindingSpec): number {
  if (state.latched) {
    return 1;
  }
  if (!state.candidate) {
    return 0;
  }
  const holdMs = Math.max(1, describe(state.candidate).holdMs);
  return Math.min(0.99, Math.max(0, (now - state.since) / holdMs));
}

/**
 * Decide whether a pose has been held long enough to run its action.
 * `now` is a monotonic millisecond clock supplied by the caller.
 */
export function stepEngine(
  state: EngineState,
  gesture: GestureId | null,
  now: number,
  describe: (gesture: GestureId) => BindingSpec,
): EngineStep {
  if (gesture === null) {
    if (state.latched === null && state.candidate === null) {
      return pack(initialEngineState(), false, false, null, 0);
    }
    const nullSince = state.nullSince ?? now;
    if (now - nullSince < RELEASE_MS) {
      const active = state.latched ?? state.candidate;
      return pack(
        { ...state, nullSince },
        false,
        false,
        active,
        holdProgress(state, now, describe),
      );
    }
    return pack(initialEngineState(), false, false, null, 0);
  }

  const spec = describe(gesture);
  const holdMs = Math.max(1, spec.holdMs);

  if (state.latched === gesture) {
    const canRepeat =
      spec.action !== "none" && spec.repeatMs != null && spec.repeatMs > 0 && now - state.lastFire >= spec.repeatMs;
    const next: EngineState = { ...state, candidate: gesture, nullSince: null };
    if (canRepeat) {
      next.lastFire = now;
      return pack(next, true, false, gesture, 1);
    }
    return pack(next, false, false, gesture, 1);
  }

  if (state.candidate !== gesture || state.latched) {
    return pack(
      {
        candidate: gesture,
        since: now,
        latched: null,
        lastFire: 0,
        nullSince: null,
      },
      false,
      false,
      gesture,
      0,
    );
  }

  if (now - state.since >= holdMs) {
    const next: EngineState = {
      candidate: gesture,
      since: state.since,
      latched: gesture,
      lastFire: now,
      nullSince: null,
    };
    return pack(next, spec.action !== "none", true, gesture, 1);
  }

  return pack(
    { ...state, candidate: gesture, nullSince: null },
    false,
    false,
    gesture,
    Math.min(0.99, (now - state.since) / holdMs),
  );
}
