/** DOM helpers for the camera. Kept out of the hook so the element can be wired up in one place. */

export function attachStream(video: HTMLVideoElement, stream: MediaStream) {
  video.srcObject = stream;
  return video.play();
}

export function detachStream(video: HTMLVideoElement | null) {
  if (!video) {
    return;
  }
  const stream = video.srcObject;
  if (stream instanceof MediaStream) {
    stream.getTracks().forEach((track) => track.stop());
  }
  video.srcObject = null;
}

export function clearCanvas(canvas: HTMLCanvasElement | null) {
  if (!canvas) {
    return;
  }
  canvas.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);
}
