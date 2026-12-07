"use client";

import { useSyncExternalStore } from "react";

import { defaultSettings, sanitizeSettings, type Settings } from "./settings";

const STORAGE_KEY = "palm.settings.v1";
const serverSettings = defaultSettings();

let cachedRaw: string | null = null;
let cachedSettings: Settings = serverSettings;
const listeners = new Set<() => void>();

function readRaw(): string {
  try {
    return window.localStorage.getItem(STORAGE_KEY) ?? "";
  } catch {
    return cachedRaw ?? "";
  }
}

function snapshot(): Settings {
  const raw = readRaw();
  if (cachedRaw !== null && raw === cachedRaw) {
    return cachedSettings;
  }
  cachedRaw = raw;
  if (!raw) {
    cachedSettings = defaultSettings();
    return cachedSettings;
  }
  try {
    cachedSettings = sanitizeSettings(JSON.parse(raw) as unknown);
  } catch {
    cachedSettings = defaultSettings();
  }
  return cachedSettings;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getPalmSettings(): Settings {
  if (typeof window === "undefined") {
    return serverSettings;
  }
  return snapshot();
}

export function setPalmSettings(next: Settings) {
  cachedSettings = next;
  cachedRaw = JSON.stringify(next);
  try {
    window.localStorage.setItem(STORAGE_KEY, cachedRaw);
  } catch {
    // The choice still applies for this visit if storage is blocked.
  }
  for (const listener of listeners) {
    listener();
  }
}

function serverSnapshot(): Settings {
  return serverSettings;
}

export function usePalmSettings(): Settings {
  return useSyncExternalStore(subscribe, snapshot, serverSnapshot);
}
