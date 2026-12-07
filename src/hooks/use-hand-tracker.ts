"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { isGestureId, type GestureId } from "@/lib/catalog";
import { classify, type Landmark } from "@/lib/gestures";
import { attachStream, clearCanvas, detachStream } from "@/lib/media-element";

export type ModelStatus =
  | { state: "loading" }
  | { state: "ready" }
  | { state: "error"; message: string };

export type CameraStatus =
  | { state: "off" }
  | { state: "starting" }
  | { state: "live" }
  | { state: "error"; message: string };

type Landmarker = {
  detectForVideo: (
    video: HTMLVideoElement,
    timestamp: number,
  ) => { landmarks: Array<Array<{ x: number; y: number; z?: number }>> };
  close: () => void;
};

const CONNECTIONS: ReadonlyArray<readonly [number, number]> = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 4],
  [0, 5],
  [5, 6],
  [6, 7],
  [7, 8],
  [5, 9],
  [9, 10],
  [10, 11],
  [11, 12],
  [9, 13],
  [13, 14],
  [14, 15],
  [15, 16],
  [13, 17],
  [0, 17],
  [17, 18],
  [18, 19],
  [19, 20],
];

const TIPS = new Set([4, 8, 12, 16, 20]);

function cameraMessage(error: unknown): string {
  const name = error instanceof DOMException ? error.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") {
    return "Palm couldn't use the camera. Allow the camera for Palm in System Settings, then try again.";
  }
  if (name === "NotFoundError" || name === "OverconstrainedError") {
    return "No camera is connected to this computer.";
  }
  if (name === "NotReadableError") {
    return "Another app is using the camera. Close it, then try again.";
  }
  return "The camera didn't start.";
}

function largestHand(hands: Landmark[][]): Landmark[] | null {
  let best: Landmark[] | null = null;
  let bestSpan = 0;
  for (const hand of hands) {
    if (hand.length < 21) {
      continue;
    }
    const span = Math.hypot(hand[0].x - hand[9].x, hand[0].y - hand[9].y);
    if (span > bestSpan) {
      best = hand;
      bestSpan = span;
    }
  }
  return best;
}

function blend(previous: Landmark[] | null, next: Landmark[]): Landmark[] {
  if (!previous || previous.length !== next.length) {
    return next;
  }
  return next.map((point, index) => ({
    x: previous[index].x * 0.45 + point.x * 0.55,
    y: previous[index].y * 0.45 + point.y * 0.55,
  }));
}

function drawHand(
  canvas: HTMLCanvasElement,
  video: HTMLVideoElement,
  landmarks: Landmark[] | null,
  lit: boolean,
) {
  const dpr = window.devicePixelRatio || 1;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (width === 0 || height === 0) {
    return;
  }
  const bitmapWidth = Math.round(width * dpr);
  const bitmapHeight = Math.round(height * dpr);
  if (canvas.width !== bitmapWidth || canvas.height !== bitmapHeight) {
    canvas.width = bitmapWidth;
    canvas.height = bitmapHeight;
  }
  const context = canvas.getContext("2d");
  if (!context) {
    return;
  }
  context.setTransform(dpr, 0, 0, dpr, 0, 0);
  context.clearRect(0, 0, width, height);
  if (!landmarks || video.videoWidth === 0 || video.videoHeight === 0) {
    return;
  }

  const scale = Math.min(width / video.videoWidth, height / video.videoHeight);
  const drawnWidth = video.videoWidth * scale;
  const drawnHeight = video.videoHeight * scale;
  const offsetX = (width - drawnWidth) / 2;
  const offsetY = (height - drawnHeight) / 2;
  const at = (index: number) => ({
    x: offsetX + landmarks[index].x * drawnWidth,
    y: offsetY + landmarks[index].y * drawnHeight,
  });

  context.lineWidth = lit ? 3 : 2.25;
  context.lineCap = "round";
  context.strokeStyle = lit ? "#f0b15a" : "rgba(244, 236, 224, 0.9)";
  context.beginPath();
  for (const [start, end] of CONNECTIONS) {
    const from = at(start);
    const to = at(end);
    context.moveTo(from.x, from.y);
    context.lineTo(to.x, to.y);
  }
  context.stroke();

  for (let index = 0; index < landmarks.length; index += 1) {
    const point = at(index);
    context.beginPath();
    context.fillStyle = TIPS.has(index) ? "#f0b15a" : "rgba(244, 236, 224, 0.95)";
    context.arc(point.x, point.y, TIPS.has(index) ? 4.4 : 2.5, 0, Math.PI * 2);
    context.fill();
  }
}

export function useHandTracker(options: {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  onSample: (gesture: GestureId | null) => void;
  attempt: number;
}) {
  const [model, setModel] = useState<ModelStatus>({ state: "loading" });
  const [camera, setCamera] = useState<CameraStatus>({ state: "off" });
  const onSampleRef = useRef(options.onSample);
  const landmarkerRef = useRef<Landmarker | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const runningRef = useRef(false);
  const frameRef = useRef(0);
  const cameraRef = useRef(camera);
  const [trackedAttempt, setTrackedAttempt] = useState(options.attempt);

  if (options.attempt !== trackedAttempt) {
    setTrackedAttempt(options.attempt);
    setModel({ state: "loading" });
  }

  useEffect(() => {
    onSampleRef.current = options.onSample;
    cameraRef.current = camera;
  });

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      const vision = await import("@mediapipe/tasks-vision");
      const create = async (delegate: "GPU" | "CPU") => {
        const fileset = await vision.FilesetResolver.forVisionTasks("/mediapipe/wasm");
        return vision.HandLandmarker.createFromOptions(fileset, {
          baseOptions: {
            modelAssetPath: "/models/hand_landmarker.task",
            delegate,
          },
          runningMode: "VIDEO",
          numHands: 2,
          minHandDetectionConfidence: 0.65,
          minHandPresenceConfidence: 0.65,
          minTrackingConfidence: 0.5,
        });
      };

      try {
        return await create("GPU");
      } catch {
        return create("CPU");
      }
    };

    load()
      .then((landmarker) => {
        if (cancelled) {
          landmarker.close();
          return;
        }
        landmarkerRef.current = landmarker;
        setModel({ state: "ready" });
      })
      .catch(() => {
        if (!cancelled) {
          setModel({
            state: "error",
            message: "Hand tracking didn't load. Check your connection and try again.",
          });
        }
      });

    return () => {
      cancelled = true;
      const current = landmarkerRef.current;
      landmarkerRef.current = null;
      try {
        current?.close();
      } catch {
        // The landmarker may already have been closed.
      }
    };
  }, [options.attempt]);

  useEffect(() => {
    return () => {
      runningRef.current = false;
      cancelAnimationFrame(frameRef.current);
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    };
  }, []);

  const stop = useCallback(() => {
    runningRef.current = false;
    cancelAnimationFrame(frameRef.current);
    detachStream(options.videoRef.current);
    streamRef.current = null;
    clearCanvas(options.canvasRef.current);
    setCamera({ state: "off" });
    onSampleRef.current(null);
  }, [options.canvasRef, options.videoRef]);

  const start = useCallback(async () => {
    if (landmarkerRef.current == null && model.state !== "ready") {
      return;
    }
    if (cameraRef.current.state === "live" || cameraRef.current.state === "starting") {
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setCamera({
        state: "error",
        message: "This page needs a secure connection before the camera can turn on.",
      });
      return;
    }

    setCamera({ state: "starting" });
    let stream: MediaStream | null = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } },
      });
      const video = options.videoRef.current;
      if (!video) {
        stream.getTracks().forEach((track) => track.stop());
        setCamera({ state: "off" });
        return;
      }
      streamRef.current = stream;
      await attachStream(video, stream);
      runningRef.current = true;
      setCamera({ state: "live" });

      let lastTimestamp = 0;
      let smoothed: Landmark[] | null = null;
      const history: Array<GestureId | null> = [];
      let stable: GestureId | null = null;

      const frame = () => {
        if (!runningRef.current) {
          return;
        }
        const landmarker = landmarkerRef.current;
        const currentVideo = options.videoRef.current;
        const canvas = options.canvasRef.current;
        if (landmarker && currentVideo && currentVideo.readyState >= 2) {
          const timestamp = Math.max(performance.now(), lastTimestamp + 1);
          lastTimestamp = timestamp;
          try {
            const result = landmarker.detectForVideo(currentVideo, timestamp);
            const hands = result.landmarks.map((hand) =>
              hand.map((point) => ({ x: point.x, y: point.y, z: point.z })),
            );
            const hand = largestHand(hands);
            smoothed = hand ? blend(smoothed, hand) : null;
            const raw = smoothed ? classify(smoothed) : null;
            history.push(raw);
            if (history.length > 5) {
              history.shift();
            }
            const counts = new Map<string, number>();
            for (const item of history) {
              const key = item ?? "none";
              counts.set(key, (counts.get(key) ?? 0) + 1);
            }
            let bestKey = "none";
            let bestCount = 0;
            for (const [key, count] of counts) {
              if (count > bestCount) {
                bestKey = key;
                bestCount = count;
              }
            }
            if (bestCount >= 3) {
              stable = isGestureId(bestKey) ? bestKey : null;
            }
            onSampleRef.current(stable);
            if (canvas) {
              drawHand(canvas, currentVideo, smoothed, stable !== null);
            }
          } catch {
            onSampleRef.current(stable);
          }
        }
        frameRef.current = requestAnimationFrame(frame);
      };

      frameRef.current = requestAnimationFrame(frame);
    } catch (error) {
      detachStream(options.videoRef.current);
      stream?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      runningRef.current = false;
      setCamera({ state: "error", message: cameraMessage(error) });
    }
  }, [model.state, options.canvasRef, options.videoRef]);

  return { model, camera, start, stop };
}
