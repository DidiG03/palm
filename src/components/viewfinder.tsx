"use client";

import { useEffect, useRef, useState } from "react";
import { Camera } from "lucide-react";

import { PoseIcon } from "@/components/pose-icon";
import { Button } from "@/components/ui/button";
import { useHandTracker } from "@/hooks/use-hand-tracker";
import { GESTURES, getGesture, type GestureId } from "@/lib/catalog";
import { cn } from "@/lib/utils";

type Hud = { active: GestureId | null; progress: number };

export function Viewfinder({
  hud,
  onSample,
  onCamera,
  onRehearse,
}: {
  hud: Hud;
  onSample: (gesture: GestureId | null) => void;
  onCamera: (live: boolean) => void;
  onRehearse: (gesture: GestureId) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [attempt, setAttempt] = useState(0);
  const { model, camera, start, stop } = useHandTracker({
    videoRef,
    canvasRef,
    onSample,
    attempt,
  });
  const onCameraRef = useRef(onCamera);

  useEffect(() => {
    onCameraRef.current = onCamera;
    onCameraRef.current(camera.state === "live");
  }, [onCamera, camera.state]);

  const pose = hud.active ? getGesture(hud.active) : null;
  const live = camera.state === "live";

  return (
    <div className="flex flex-col gap-4">
      <div className="viewfinder-well relative aspect-[3/4] overflow-hidden rounded-[1.75rem] border border-white/10 shadow-[0_24px_80px_rgba(0,0,0,0.35)] sm:aspect-[4/3]">
        <div className={cn("absolute inset-0", live ? "-scale-x-100" : "invisible")}>
          <video ref={videoRef} className="h-full w-full object-contain" autoPlay playsInline muted />
          <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
        </div>

        {!live ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center px-8 py-10 text-center">
            <HandMark className="size-16 sm:size-24" />
            <p className="mt-4 text-balance font-heading text-3xl tracking-tight text-foreground sm:text-4xl">
              {model.state === "loading" ? "Getting ready" : "Show Palm your hand"}
            </p>
            <p className="mt-2 max-w-sm text-sm leading-6 text-muted-foreground">
              {model.state === "error"
                ? model.message
                : camera.state === "error"
                  ? camera.message
                  : "Thumbs change the volume. A fist mutes. An open palm plays or pauses."}
            </p>
            <div className="mt-5">
              {model.state === "error" ? (
                <Button type="button" onClick={() => setAttempt((value) => value + 1)} className="h-11 px-4">
                  Try hand tracking again
                </Button>
              ) : (
                <Button
                  type="button"
                  onClick={() => void start()}
                  disabled={model.state !== "ready" || camera.state === "starting"}
                  className="h-11 px-4"
                >
                  <Camera />
                  {model.state === "loading"
                    ? "Preparing hand tracking"
                    : camera.state === "starting"
                      ? "Starting camera"
                      : camera.state === "error"
                        ? "Try the camera again"
                        : "Use camera"}
                </Button>
              )}
            </div>
          </div>
        ) : (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 bg-gradient-to-t from-black/70 via-black/25 to-transparent p-4 sm:p-5">
            <div className="drop-shadow-[0_2px_10px_rgba(0,0,0,0.75)]">
              <p className="text-[0.68rem] font-medium tracking-[0.18em] text-white/70 uppercase">Pose</p>
              <p className="font-heading text-3xl tracking-tight text-white sm:text-4xl">
                {pose ? pose.name : "Show your hand"}
              </p>
            </div>
            <ProgressRing progress={pose ? hud.progress : 0} />
          </div>
        )}

        <div className="pointer-events-none absolute inset-3 rounded-[1.2rem] border border-white/10">
          <span className="absolute top-0 left-0 size-4 border-t-2 border-l-2 border-primary" />
          <span className="absolute top-0 right-0 size-4 border-t-2 border-r-2 border-primary" />
          <span className="absolute bottom-0 left-0 size-4 border-b-2 border-l-2 border-primary" />
          <span className="absolute right-0 bottom-0 size-4 border-r-2 border-b-2 border-primary" />
        </div>

        {live ? (
          <Button type="button" variant="secondary" size="sm" className="absolute top-3 right-3 z-10" onClick={stop}>
            Stop camera
          </Button>
        ) : null}
      </div>

      <div>
        <p className="mb-2 text-xs font-medium tracking-[0.16em] text-muted-foreground uppercase">Or tap a pose</p>
        <div className="grid grid-cols-4 gap-2">
          {GESTURES.map((gesture) => {
            const pressed = hud.active === gesture.id;
            return (
              <button
                key={gesture.id}
                type="button"
                onClick={() => onRehearse(gesture.id)}
                aria-pressed={pressed}
                className={cn(
                  "flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl border px-1 py-2 text-[0.72rem] leading-tight transition-colors",
                  pressed
                    ? "border-primary bg-primary/15 text-primary"
                    : "border-border bg-card text-muted-foreground hover:text-foreground",
                )}
              >
                <PoseIcon id={gesture.id} className="size-5" />
                {gesture.short}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function ProgressRing({ progress }: { progress: number }) {
  const length = 94.2;
  const dash = Math.max(0, Math.min(1, progress)) * length;
  return (
    <svg viewBox="0 0 36 36" className="size-14 shrink-0 -rotate-90 drop-shadow-[0_2px_8px_rgba(0,0,0,0.6)]" aria-hidden>
      <circle cx="18" cy="18" r="15" fill="none" stroke="white" strokeOpacity="0.28" strokeWidth="2.4" />
      <circle
        cx="18"
        cy="18"
        r="15"
        fill="none"
        stroke="#f0b15a"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeDasharray={`${dash} ${length}`}
      />
    </svg>
  );
}

function HandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 120" className={cn("text-primary", className)} fill="none" aria-hidden>
      <path
        d="M46 78V38M60 82V30M74 80V40M86 74V50"
        stroke="currentColor"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <path
        d="M34 58c0-6 5-10 10-10 4 0 7 2 8 5v28c0 16-10 26-24 26"
        stroke="currentColor"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <path
        d="M36 70c8 6 22 10 38 10 12 0 22-4 28-10"
        stroke="currentColor"
        strokeWidth="6"
        strokeLinecap="round"
      />
    </svg>
  );
}
