import assert from "node:assert/strict";
import test from "node:test";

import { GESTURE_IDS } from "./catalog";
import { createLimiter } from "./rate-limit";
import { defaultSettings, sanitizeSettings } from "./settings";

test("defaults cover every pose and live starts off", () => {
  const settings = defaultSettings();
  assert.equal(settings.live, false);
  for (const id of GESTURE_IDS) {
    assert.ok(settings.bindings[id]);
  }
});

test("stored settings drop anything that is not a known choice", () => {
  const settings = sanitizeSettings({
    live: true,
    sound: false,
    media: "itunes",
    bridgeCode: "ab cd!",
    bindings: { thumbs_up: "lock_screen", fist: "shutdown", extra: "volume_up" },
  });
  assert.equal(settings.live, true);
  assert.equal(settings.sound, false);
  assert.equal(settings.media, "music");
  assert.equal(settings.bridgeCode, "ABCD");
  assert.equal(settings.bindings.thumbs_up, "lock_screen");
  assert.equal(settings.bindings.fist, "mute_toggle");
});

test("limiter blocks a burst and then allows a later call", () => {
  const allow = createLimiter(2, 1000);
  assert.equal(allow("a", 0), true);
  assert.equal(allow("a", 10), true);
  assert.equal(allow("a", 20), false);
  assert.equal(allow("b", 20), true);
  assert.equal(allow("a", 1200), true);
});
