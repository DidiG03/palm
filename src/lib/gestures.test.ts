import assert from "node:assert/strict";
import test from "node:test";

import { classify, type Landmark } from "./gestures";

type Finger = "out" | "in";
type Thumb = "up" | "down" | "in" | "pinch";

function build(spec: {
  index: Finger;
  middle: Finger;
  ring: Finger;
  pinky: Finger;
  thumb: Thumb;
}): Landmark[] {
  const wrist = { x: 0.5, y: 0.8 };
  const mcps = {
    index: { x: 0.4, y: 0.56 },
    middle: { x: 0.5, y: 0.54 },
    ring: { x: 0.6, y: 0.56 },
    pinky: { x: 0.7, y: 0.6 },
  };
  const landmarks: Landmark[] = Array.from({ length: 21 }, () => ({ ...wrist }));
  landmarks[0] = wrist;

  const fingers = [
    { name: "index" as const, mcp: 5, pip: 6, dip: 7, tip: 8 },
    { name: "middle" as const, mcp: 9, pip: 10, dip: 11, tip: 12 },
    { name: "ring" as const, mcp: 13, pip: 14, dip: 15, tip: 16 },
    { name: "pinky" as const, mcp: 17, pip: 18, dip: 19, tip: 20 },
  ];

  for (const finger of fingers) {
    const mcp = mcps[finger.name];
    const vx = mcp.x - wrist.x;
    const vy = mcp.y - wrist.y;
    landmarks[finger.mcp] = mcp;
    if (spec[finger.name] === "out") {
      landmarks[finger.pip] = { x: wrist.x + vx * 1.55, y: wrist.y + vy * 1.55 };
      landmarks[finger.dip] = { x: wrist.x + vx * 1.85, y: wrist.y + vy * 1.85 };
      landmarks[finger.tip] = { x: wrist.x + vx * 2.2, y: wrist.y + vy * 2.2 };
    } else {
      landmarks[finger.pip] = { x: wrist.x + vx * 1.4, y: wrist.y + vy * 1.4 };
      landmarks[finger.dip] = { x: wrist.x + vx * 1.1, y: wrist.y + vy * 1.1 };
      landmarks[finger.tip] = { x: wrist.x + vx * 0.7, y: wrist.y + vy * 0.7 };
    }
  }

  landmarks[1] = { x: 0.42, y: 0.72 };
  landmarks[2] = { x: 0.36, y: 0.68 };
  if (spec.thumb === "up") {
    landmarks[3] = { x: 0.34, y: 0.5 };
    landmarks[4] = { x: 0.3, y: 0.32 };
  } else if (spec.thumb === "down") {
    landmarks[3] = { x: 0.34, y: 0.84 };
    landmarks[4] = { x: 0.32, y: 0.98 };
  } else if (spec.thumb === "pinch") {
    landmarks[3] = { x: landmarks[8].x + 0.01, y: landmarks[8].y + 0.01 };
    landmarks[4] = { x: landmarks[8].x, y: landmarks[8].y };
  } else {
    landmarks[3] = { x: 0.44, y: 0.66 };
    landmarks[4] = { x: 0.5, y: 0.64 };
  }
  return landmarks;
}

const curled = { index: "in", middle: "in", ring: "in", pinky: "in" } as const;

test("names the eight poses", () => {
  assert.equal(classify(build({ ...curled, thumb: "up" })), "thumbs_up");
  assert.equal(classify(build({ ...curled, thumb: "down" })), "thumbs_down");
  assert.equal(classify(build({ ...curled, thumb: "in" })), "fist");
  assert.equal(
    classify(build({ index: "out", middle: "out", ring: "out", pinky: "out", thumb: "in" })),
    "open_palm",
  );
  assert.equal(
    classify(build({ index: "out", middle: "out", ring: "in", pinky: "in", thumb: "in" })),
    "peace",
  );
  assert.equal(
    classify(build({ index: "out", middle: "in", ring: "in", pinky: "in", thumb: "in" })),
    "point",
  );
  assert.equal(
    classify(build({ index: "out", middle: "out", ring: "out", pinky: "in", thumb: "in" })),
    "three",
  );
  assert.equal(
    classify(build({ index: "in", middle: "out", ring: "out", pinky: "out", thumb: "pinch" })),
    "ok",
  );
});

test("an open palm is not an OK sign", () => {
  const palm = build({ index: "out", middle: "out", ring: "out", pinky: "out", thumb: "in" });
  assert.equal(classify(palm), "open_palm");
});

test("ignores a hand that is too small or incomplete", () => {
  assert.equal(classify([{ x: 0, y: 0 }]), null);
  assert.equal(
    classify(Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5 }))),
    null,
  );
});
