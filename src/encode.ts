import { applyPalette, GIFEncoder, quantize } from "gifenc";
import { ArrayBufferTarget, Muxer } from "mp4-muxer";
import { duration, screen } from "./film";
import type { Recap } from "./recap";
import { loadType } from "./stage";

export class GifSizeError extends Error {}
export type Format = "mp4" | "gif" | "png";
const video: VideoEncoderConfig = {
  codec: "avc1.420028",
  width: 864,
  height: 1080,
  framerate: 24,
  bitrate: 6_000_000,
  latencyMode: "quality",
  avc: { format: "avc" },
};
export async function supportsVideo() {
  try {
    return (await VideoEncoder.isConfigSupported(video)).supported === true;
  } catch {
    return false;
  }
}

// Frequent flat colors get palette entries of their own. A palette of averages would shift them from
// one frame to the next and leave marks where a page changed.
function paletteOf(data: Uint8ClampedArray, colors: Uint32Array) {
  const counts = new Map<number, number>();
  for (let i = 0; i < colors.length; i += 5) counts.set(colors[i], (counts.get(colors[i]) ?? 0) + 1);
  const flat = [...counts]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 16)
    .map(([c]) => [c & 255, (c >> 8) & 255, (c >> 16) & 255]);
  return [...flat, ...quantize(data, 63 - flat.length)];
}
export async function encode(
  film: Recap,
  logo: HTMLImageElement,
  format: Format,
  signal: AbortSignal,
  progress: (percent: number) => void,
) {
  const canvas = document.createElement("canvas");
  canvas.width = format === "png" ? 1080 : format === "gif" ? 480 : video.width;
  canvas.height = canvas.width * 1.25;
  const { width, height } = canvas;
  const ctx = canvas.getContext("2d", { willReadFrequently: format === "gif" });
  if (!ctx) throw Error("Canvas unavailable");
  await Promise.all([logo.decode(), loadType()]);
  signal.throwIfAborted();
  const draw = screen(canvas, film, logo);
  if (format === "png") {
    draw(duration);
    return new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(Error("PNG unavailable")))),
    );
  }
  const fps = format === "gif" ? 10 : 24;
  const frames = duration * fps;
  const gif = format === "gif" ? GIFEncoder() : undefined;
  const mux =
    format === "mp4"
      ? new Muxer({
          target: new ArrayBufferTarget(),
          video: { codec: "avc", width, height, frameRate: fps },
          fastStart: "in-memory",
        })
      : undefined;
  let error: unknown;
  let written = 0;
  let shown: Uint32Array | undefined;
  let palette: number[][] | undefined;
  const encoder = mux
    ? new VideoEncoder({
        output: (chunk, meta) => {
          try {
            mux.addVideoChunk(chunk, meta);
            written++;
          } catch (e) {
            error = e;
          }
        },
        error: (e) => {
          error = e;
        },
      })
    : undefined;
  const close = () => {
    if (encoder && encoder.state !== "closed") encoder.close();
  };
  signal.addEventListener("abort", close);
  try {
    encoder?.configure(video);
    const time = (n: number) => Math.round((n * 1e6) / fps);
    for (let i = 0; i < frames; i++) {
      signal.throwIfAborted();
      if (error) throw error;
      draw(i / fps);
      if (gif) {
        const pixels = ctx.getImageData(0, 0, width, height);
        const colors = new Uint32Array(pixels.data.buffer);
        const still = shown?.every((color, at) => color === colors[at]);
        if (!still || !palette) palette = paletteOf(pixels.data, colors);
        const frame = still ? new Uint8Array(colors.length) : applyPalette(pixels.data, palette);
        // Leave out pixels that did not change. A held scene then costs almost nothing.
        const clear = palette.length;
        if (shown)
          for (let at = 0; at < colors.length; at++) if (shown[at] === colors[at]) frame[at] = clear;
        gif.writeFrame(frame, width, height, {
          palette: [...palette, [0, 0, 0]],
          delay: 1000 / fps,
          repeat: 0,
          transparent: Boolean(shown),
          transparentIndex: clear,
          dispose: 1,
        });
        shown = colors;
      } else if (encoder) {
        const frame = new VideoFrame(canvas, { timestamp: time(i), duration: time(i + 1) - time(i) });
        try {
          encoder.encode(frame, { keyFrame: i % (fps * 2) === 0 });
        } finally {
          frame.close();
        }
        if (encoder.encodeQueueSize > 6) await encoder.flush();
      }
      if (i % 3 === 0) {
        progress(Math.floor((100 * i) / frames));
        await new Promise((resolve) => setTimeout(resolve, 0));
      }
    }
    signal.throwIfAborted();
    if (gif) {
      gif.finish();
      const result = new Blob([gif.bytes()], { type: "image/gif" });
      if (result.size > 5_000_000) throw new GifSizeError();
      return result;
    }
    if (!encoder || !mux) throw Error("No encoder");
    await encoder.flush();
    if (error) throw error;
    if (written !== frames) throw Error("Incomplete video");
    mux.finalize();
    return new Blob([mux.target.buffer], { type: "video/mp4" });
  } finally {
    signal.removeEventListener("abort", close);
    close();
  }
}
