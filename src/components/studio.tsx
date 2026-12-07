"use client";

import { useCallback, useEffect, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";

import { PoseIcon } from "@/components/pose-icon";
import { Viewfinder } from "@/components/viewfinder";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import {
  ACTIONS,
  DEFAULT_BINDINGS,
  GESTURES,
  describeBinding,
  getAction,
  getGesture,
  isActionId,
  type ActionId,
  type GestureId,
} from "@/lib/catalog";
import { requestPerform, requestPlatform } from "@/lib/client-perform";
import { initialEngineState, stepEngine, type EngineState } from "@/lib/engine";
import { getPalmSettings, setPalmSettings, usePalmSettings } from "@/lib/palm-store";
import type { Settings } from "@/lib/settings";
import { cn } from "@/lib/utils";

type Hud = { active: GestureId | null; progress: number };

type LogTone = "done" | "preview" | "held" | "error" | "sending";

type LogEntry = {
  id: string;
  title: string;
  message: string;
  at: number;
  tone: LogTone;
};

type LinkState = { mode: "checking" } | { mode: "mac" } | { mode: "preview" } | { mode: "browser" };

const timeFormat = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });
const tick = makeTicker();
let engineState: EngineState = initialEngineState();

function resetEngine() {
  engineState = initialEngineState();
}

function makeTicker() {
  let context: AudioContext | null = null;
  return (enabled: boolean) => {
    if (!enabled) {
      return;
    }
    if (!context) {
      context = new AudioContext();
    }
    if (context.state === "suspended") {
      void context.resume();
    }
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = 620;
    const start = context.currentTime;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.045, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.12);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + 0.13);
  };
}

function linkCopy(link: LinkState): { title: string; detail: string } {
  if (link.mode === "checking") {
    return { title: "Opening", detail: "Getting Palm ready." };
  }
  if (link.mode === "mac") {
    return { title: "This Mac", detail: "A held pose changes this Mac." };
  }
  if (link.mode === "browser") {
    return { title: "App window", detail: "Start Palm with npm start. Actions run in the app window." };
  }
  return {
    title: "Preview",
    detail: "This computer isn't a Mac. Poses are recognized, and the log shows what your Mac would do.",
  };
}

export function Studio() {
  const settings = usePalmSettings();
  const [hud, setHud] = useState<Hud>({ active: null, progress: 0 });
  const [log, setLog] = useState<LogEntry[]>([]);
  const [link, setLink] = useState<LinkState>({ mode: "checking" });
  const [cameraLive, setCameraLive] = useState(false);

  const applyLink = useCallback((next: LinkState) => {
    setLink(next);
  }, []);

  const changeSettings = useCallback((recipe: (current: Settings) => Settings) => {
    const previous = getPalmSettings();
    const next = recipe(previous);
    setPalmSettings(next);
    if (next.live !== previous.live || next.bindings !== previous.bindings) {
      resetEngine();
      setHud({ active: null, progress: 0 });
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const info = await requestPlatform();
      const next: LinkState = !info.app ? { mode: "browser" } : info.mac ? { mode: "mac" } : { mode: "preview" };
      if (!cancelled) {
        applyLink(next);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [applyLink]);

  const pushLog = useCallback((entry: Omit<LogEntry, "id" | "at">) => {
    const item: LogEntry = { ...entry, id: crypto.randomUUID(), at: Date.now() };
    setLog((current) => [item, ...current].slice(0, 8));
  }, []);

  const deliver = useCallback(
    async (pose: GestureId, action: ActionId) => {
      const current = getPalmSettings();
      const entry: LogEntry = {
        id: crypto.randomUUID(),
        at: Date.now(),
        title: `${getGesture(pose).name} · ${getAction(action).name}`,
        message: "Sending…",
        tone: "sending",
      };
      setLog((items) => [entry, ...items].slice(0, 8));
      const result = await requestPerform(action, current.media);
      const tone: LogTone = result.ok ? (result.simulated ? "preview" : "done") : "error";
      setLog((items) =>
        items.map((item) => (item.id === entry.id ? { ...item, message: result.message, tone } : item)),
      );
      if (result.ok) {
        tick(getPalmSettings().sound);
      }
    },
    [],
  );

  const onSample = useCallback(
    (gesture: GestureId | null) => {
      const current = getPalmSettings();
      const step = stepEngine(engineState, gesture, performance.now(), (id) => describeBinding(current.bindings, id));
      engineState = step.state;
      setHud((previous) => {
        if (previous.active === step.active && Math.abs(previous.progress - step.progress) < 0.03) {
          return previous;
        }
        return { active: step.active, progress: step.progress };
      });

      if (step.justLatched && step.active) {
        const actionId = current.bindings[step.active];
        if (!current.live) {
          pushLog({
            title: getGesture(step.active).name,
            message: "Live is off, so nothing was sent. Turn Live on and hold the pose again.",
            tone: "held",
          });
          return;
        }
        if (actionId === "none") {
          pushLog({
            title: getGesture(step.active).name,
            message: "This pose is set to do nothing.",
            tone: "held",
          });
          return;
        }
      }

      if (step.fire && step.active && current.live) {
        const actionId = current.bindings[step.active];
        if (actionId !== "none") {
          void deliver(step.active, actionId);
        }
      }
    },
    [deliver, pushLog],
  );

  const rehearse = (gesture: GestureId) => {
    const actionId = settings.bindings[gesture];
    setHud({ active: gesture, progress: 1 });
    if (!cameraLive) {
      window.setTimeout(() => {
        setHud((current) => (current.active === gesture ? { active: null, progress: 0 } : current));
      }, 1400);
    }
    if (!settings.live) {
      pushLog({
        title: getGesture(gesture).name,
        message: "Live is off, so nothing was sent.",
        tone: "held",
      });
      return;
    }
    if (actionId === "none") {
      pushLog({
        title: getGesture(gesture).name,
        message: "This pose is set to do nothing.",
        tone: "held",
      });
      return;
    }
    void deliver(gesture, actionId);
  };

  const status = linkCopy(link);
  const latest = log[0];

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-6 sm:px-6 lg:py-10">
      {link.mode === "mac" ? <div className="app-drag -mx-4 mb-2 h-6 shrink-0 sm:-mx-6" /> : null}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium tracking-[0.22em] text-primary uppercase">Hand control</p>
          <h1 className="mt-1 font-heading text-5xl tracking-tight">Palm</h1>
          <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">
            Hold a pose in front of the camera. Your Mac takes it from there.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="rounded-full border border-border bg-card px-3 py-1.5 text-sm">
            <span className="font-medium">{status.title}</span>
            <span className="sr-only">. {status.detail}</span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-pressed={settings.sound}
            onClick={() => changeSettings((current) => ({ ...current, sound: !current.sound }))}
          >
            {settings.sound ? <Volume2 /> : <VolumeX />}
            {settings.sound ? "Sound on" : "Sound off"}
          </Button>
        </div>
      </header>

      <p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground">{status.detail}</p>

      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[minmax(0,1.35fr)_minmax(18rem,0.8fr)]">
        <Viewfinder hud={hud} onSample={onSample} onCamera={setCameraLive} onRehearse={rehearse} />

        <aside className="flex flex-col gap-4">
          <section className="rounded-2xl border border-border bg-card p-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="font-medium">Live</h2>
                <p className="mt-1 text-sm leading-5 text-muted-foreground">
                  {settings.live
                    ? "A held pose is sent."
                    : "Poses are watched, and nothing is sent."}
                </p>
              </div>
              <Switch
                checked={settings.live}
                onCheckedChange={(checked) => changeSettings((current) => ({ ...current, live: checked }))}
                aria-label="Send poses to the Mac"
              />
            </div>
          </section>

          <section className="rounded-2xl border border-border bg-card p-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-medium">Poses</h2>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => changeSettings((current) => ({ ...current, bindings: { ...DEFAULT_BINDINGS } }))}
              >
                Reset
              </Button>
            </div>
            <ul className="mt-3 flex flex-col">
              {GESTURES.map((gesture, index) => {
                const active = hud.active === gesture.id;
                const actionId = settings.bindings[gesture.id];
                return (
                  <li key={gesture.id} className={cn(index > 0 && "border-t border-border")}>
                    <div className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex min-w-0 items-start gap-3">
                        <span
                          className={cn(
                            "mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg border",
                            active ? "border-primary text-primary" : "border-border text-muted-foreground",
                          )}
                        >
                          <PoseIcon id={gesture.id} className="size-5" />
                        </span>
                        <div className="min-w-0">
                          <p className="font-medium">{gesture.name}</p>
                          <p className="text-sm leading-5 text-muted-foreground">{gesture.how}</p>
                        </div>
                      </div>
                      <Select
                        value={actionId}
                        onValueChange={(value) => {
                          if (!isActionId(value)) {
                            return;
                          }
                          changeSettings((current) => ({
                            ...current,
                            bindings: { ...current.bindings, [gesture.id]: value },
                          }));
                        }}
                      >
                        <SelectTrigger className="w-full sm:w-44" aria-label={`Action for ${gesture.name}`}>
                          {getAction(actionId).name}
                        </SelectTrigger>
                        <SelectContent align="end">
                          {ACTIONS.map((action) => (
                            <SelectItem key={action.id} value={action.id}>
                              {action.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="mb-3 h-1 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full bg-primary motion-safe:transition-[width] motion-safe:duration-150"
                        style={{ width: active ? `${Math.round(hud.progress * 100)}%` : "0%" }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
            <p className="text-sm leading-5 text-muted-foreground">
              Volume and mute work as soon as Palm is running on your Mac. Playback, Mission Control, the desktop,
              screenshots, and locking may ask for a macOS permission the first time.
            </p>
          </section>

          <section className="rounded-2xl border border-border bg-card p-4">
            <h2 className="font-medium">Music app</h2>
            <p className="mt-1 text-sm leading-5 text-muted-foreground">Play, next, and previous use this app.</p>
            <Select
              value={settings.media}
              onValueChange={(value) => {
                if (value === "music" || value === "spotify") {
                  changeSettings((current) => ({ ...current, media: value }));
                }
              }}
            >
              <SelectTrigger className="mt-3 w-full" aria-label="Music app">
                {settings.media === "spotify" ? "Spotify" : "Music"}
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="music">Music</SelectItem>
                <SelectItem value="spotify">Spotify</SelectItem>
              </SelectContent>
            </Select>
          </section>

          <section className="rounded-2xl border border-border bg-card p-4">
            <h2 className="font-medium">Recent</h2>
            {log.length === 0 ? (
              <p className="mt-2 text-sm leading-5 text-muted-foreground">
                Held poses and taps show up here.
              </p>
            ) : (
              <ul className="mt-3 flex flex-col gap-3">
                {log.map((entry) => (
                  <li key={entry.id} className="flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium">{entry.title}</p>
                      <Tone tone={entry.tone} />
                    </div>
                    <p className="text-sm leading-5 text-muted-foreground">{entry.message}</p>
                    <p className="text-xs text-muted-foreground tabular-nums">{timeFormat.format(entry.at)}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>

      <Separator className="mt-10" />
      <p className="mt-4 max-w-2xl text-sm leading-6 text-muted-foreground">
        The camera picture stays on this computer. Palm does not upload it. With Live on, a held pose runs its action.
      </p>
      <p className="sr-only" aria-live="polite">
        {latest ? `${latest.title}. ${latest.message}` : ""}
      </p>
    </div>
  );
}

function Tone({ tone }: { tone: LogTone }) {
  if (tone === "done") {
    return <Badge>Sent</Badge>;
  }
  if (tone === "preview") {
    return <Badge variant="outline">Preview</Badge>;
  }
  if (tone === "error") {
    return <Badge variant="destructive">Not done</Badge>;
  }
  if (tone === "sending") {
    return <Badge variant="outline">Sending</Badge>;
  }
  return <Badge variant="secondary">Watched</Badge>;
}
