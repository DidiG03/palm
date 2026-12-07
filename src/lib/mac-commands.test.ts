import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";

import { ACTION_IDS } from "./catalog";
import { resolveCommand } from "./mac-commands";
import { explainFailure } from "./run-action";

test("every action resolves to a fixed command", () => {
  for (const action of ACTION_IDS) {
    const command = resolveCommand(action, "music");
    assert.ok(command.preview.length > 0);
    if (command.kind === "osascript") {
      assert.equal(command.script.includes("$"), false);
      assert.equal(command.script.includes("`"), false);
    }
  }
});

test("the player choice only swaps a fixed app name", () => {
  const music = resolveCommand("play_pause", "music");
  const spotify = resolveCommand("play_pause", "spotify");
  assert.equal(music.kind, "osascript");
  assert.equal(spotify.kind, "osascript");
  if (music.kind === "osascript" && spotify.kind === "osascript") {
    assert.match(music.script, /tell application "Music" to playpause/);
    assert.match(spotify.script, /tell application "Spotify" to playpause/);
  }
  const volumeMusic = resolveCommand("volume_up", "music");
  const volumeSpotify = resolveCommand("volume_up", "spotify");
  if (volumeMusic.kind === "osascript" && volumeSpotify.kind === "osascript") {
    assert.equal(volumeMusic.script, volumeSpotify.script);
  }
});

test("screenshot paths are generated filenames on the Desktop", () => {
  const command = resolveCommand("screenshot", "music");
  assert.equal(command.kind, "screencapture");
  if (command.kind === "screencapture") {
    assert.match(path.basename(command.file), /^Palm-\d{4}-\d{2}-\d{2}-\d{2}-\d{2}-\d{2}\.png$/);
    assert.equal(command.file.includes(".."), false);
    assert.equal(path.basename(path.dirname(command.file)), "Desktop");
  }
});

test("failure text does not echo the system message", () => {
  const message = explainFailure("osascript is not allowed assistive access (1002) secret-path /Users/private");
  assert.equal(message.includes("secret-path"), false);
  assert.equal(message.includes("/Users/private"), false);
  assert.match(message, /Accessibility/);
});
