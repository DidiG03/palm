import assert from "node:assert/strict";
import test from "node:test";

import type { GestureId } from "./catalog";
import { initialEngineState, stepEngine, type BindingSpec } from "./engine";

function describe(gesture: GestureId): BindingSpec {
  if (gesture === "thumbs_up" || gesture === "thumbs_down") {
    return { action: "volume_up", holdMs: 300, repeatMs: 500 };
  }
  if (gesture === "open_palm") {
    return { action: "none", holdMs: 300, repeatMs: null };
  }
  return { action: "mute_toggle", holdMs: 300, repeatMs: null };
}

test("fires once a pose has been held, then waits for a release", () => {
  let state = initialEngineState();
  let step = stepEngine(state, "fist", 0, describe);
  state = step.state;
  assert.equal(step.fire, false);

  step = stepEngine(state, "fist", 299, describe);
  assert.equal(step.fire, false);
  assert.ok(step.progress > 0.9);

  step = stepEngine(step.state, "fist", 300, describe);
  assert.equal(step.fire, true);
  assert.equal(step.justLatched, true);

  step = stepEngine(step.state, "fist", 600, describe);
  assert.equal(step.fire, false);
  assert.equal(step.justLatched, false);
});

test("repeats volume while the thumb stays up", () => {
  let step = stepEngine(initialEngineState(), "thumbs_up", 0, describe);
  step = stepEngine(step.state, "thumbs_up", 300, describe);
  assert.equal(step.fire, true);

  step = stepEngine(step.state, "thumbs_up", 799, describe);
  assert.equal(step.fire, false);

  step = stepEngine(step.state, "thumbs_up", 800, describe);
  assert.equal(step.fire, true);
  assert.equal(step.justLatched, false);
});

test("a brief gap does not retrigger", () => {
  let step = stepEngine(initialEngineState(), "fist", 0, describe);
  step = stepEngine(step.state, "fist", 300, describe);
  assert.equal(step.fire, true);

  step = stepEngine(step.state, null, 400, describe);
  assert.equal(step.active, "fist");
  step = stepEngine(step.state, "fist", 500, describe);
  assert.equal(step.fire, false);
});

test("a pose set to do nothing latches without firing", () => {
  let step = stepEngine(initialEngineState(), "open_palm", 0, describe);
  step = stepEngine(step.state, "open_palm", 300, describe);
  assert.equal(step.fire, false);
  assert.equal(step.justLatched, true);
  assert.equal(step.active, "open_palm");
});

test("switching poses starts the hold over", () => {
  let step = stepEngine(initialEngineState(), "fist", 0, describe);
  step = stepEngine(step.state, "fist", 200, describe);
  step = stepEngine(step.state, "point", 200, describe);
  assert.equal(step.progress, 0);
  step = stepEngine(step.state, "point", 499, describe);
  assert.equal(step.fire, false);
  step = stepEngine(step.state, "point", 500, describe);
  assert.equal(step.fire, true);
});
