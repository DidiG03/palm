import assert from "node:assert/strict";
import test from "node:test";

import { parsePerformBody, rejectCrossSite } from "./guard";

test("allows same-origin and browser-less requests with an origin", () => {
  const same = new Request("http://127.0.0.1/api/perform", {
    method: "POST",
    headers: { "sec-fetch-site": "same-origin" },
  });
  assert.equal(rejectCrossSite(same), null);

  const user = new Request("http://127.0.0.1/api/perform", {
    method: "POST",
    headers: { "sec-fetch-site": "none" },
  });
  assert.equal(rejectCrossSite(user), null);

  const older = new Request("http://127.0.0.1/api/perform", {
    method: "POST",
    headers: { origin: "http://127.0.0.1:3847" },
  });
  assert.equal(rejectCrossSite(older), null);
});

test("refuses other sites and origin-less requests", async () => {
  const cross = new Request("http://127.0.0.1/api/perform", {
    method: "POST",
    headers: { "sec-fetch-site": "cross-site", origin: "https://example.com" },
  });
  const refused = rejectCrossSite(cross);
  assert.equal(refused?.status, 403);

  const bare = new Request("http://127.0.0.1/api/perform", { method: "POST" });
  assert.equal(rejectCrossSite(bare)?.status, 403);

  const literalNull = new Request("http://127.0.0.1/api/perform", {
    method: "POST",
    headers: { origin: "null" },
  });
  assert.equal(rejectCrossSite(literalNull)?.status, 403);
});

test("reads only known actions and players", () => {
  assert.deepEqual(parsePerformBody({ action: "volume_up" }), { action: "volume_up", media: "music" });
  assert.deepEqual(parsePerformBody({ action: "play_pause", media: "spotify" }), {
    action: "play_pause",
    media: "spotify",
  });
  assert.equal(parsePerformBody({ action: "rm -rf /" }), null);
  assert.equal(parsePerformBody({ action: "volume_up", media: "vlc" }), null);
  assert.equal(parsePerformBody(null), null);
});
