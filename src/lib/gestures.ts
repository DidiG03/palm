import type { GestureId } from "./catalog";

export type Landmark = {
  x: number;
  y: number;
  z?: number;
};

const WRIST = 0;
const THUMB_MCP = 2;
const THUMB_TIP = 4;
const INDEX_TIP = 8;
const MIDDLE_MCP = 9;
const PINKY_MCP = 17;

const FINGERS = [
  { name: "index", tip: 8, pip: 6 },
  { name: "middle", tip: 12, pip: 10 },
  { name: "ring", tip: 16, pip: 14 },
  { name: "pinky", tip: 20, pip: 18 },
] as const;

function distance(a: Landmark, b: Landmark): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Distance from wrist to the middle knuckle. Poses are judged against this, so hand size does not matter. */
export function palmSpan(landmarks: readonly Landmark[]): number {
  if (landmarks.length < 21) {
    return 0;
  }
  return distance(landmarks[WRIST], landmarks[MIDDLE_MCP]);
}

function fingerExtended(landmarks: readonly Landmark[], tip: number, pip: number): boolean {
  const wrist = landmarks[WRIST];
  return distance(landmarks[tip], wrist) > distance(landmarks[pip], wrist) * 1.12;
}

/**
 * Turn 21 hand landmarks into one pose.
 * The order is specific shapes first, so an OK sign is not also read as an open palm.
 */
export function classify(landmarks: readonly Landmark[]): GestureId | null {
  if (landmarks.length < 21) {
    return null;
  }

  const palm = palmSpan(landmarks);
  if (palm < 0.08) {
    return null;
  }

  const extended = {
    index: fingerExtended(landmarks, FINGERS[0].tip, FINGERS[0].pip),
    middle: fingerExtended(landmarks, FINGERS[1].tip, FINGERS[1].pip),
    ring: fingerExtended(landmarks, FINGERS[2].tip, FINGERS[2].pip),
    pinky: fingerExtended(landmarks, FINGERS[3].tip, FINGERS[3].pip),
  };

  const pinch = distance(landmarks[THUMB_TIP], landmarks[INDEX_TIP]) < palm * 0.38;
  if (pinch && extended.middle && extended.ring && extended.pinky) {
    return "ok";
  }

  const raised = [extended.index, extended.middle, extended.ring, extended.pinky].filter(Boolean).length;
  const thumbOut =
    distance(landmarks[THUMB_TIP], landmarks[PINKY_MCP]) >
    distance(landmarks[THUMB_MCP], landmarks[PINKY_MCP]) * 1.2;
  const thumbDy = (landmarks[THUMB_TIP].y - landmarks[THUMB_MCP].y) / palm;

  if (raised === 0 && thumbOut && thumbDy < -0.55) {
    return "thumbs_up";
  }
  if (raised === 0 && thumbOut && thumbDy > 0.55) {
    return "thumbs_down";
  }
  if (extended.index && !extended.middle && !extended.ring && !extended.pinky) {
    return "point";
  }
  if (extended.index && extended.middle && !extended.ring && !extended.pinky) {
    return "peace";
  }
  if (extended.index && extended.middle && extended.ring && !extended.pinky) {
    return "three";
  }
  if (raised === 0 && !thumbOut) {
    return "fist";
  }
  if (raised === 4) {
    return "open_palm";
  }
  return null;
}
