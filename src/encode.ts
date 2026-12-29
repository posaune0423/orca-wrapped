import { GIFEncoder, applyPalette, quantize } from "gifenc";
import { Muxer, ArrayBufferTarget } from "mp4-muxer";
import { draw, duration } from "./film";
import type { Recap } from "./recap";
import type { Language } from "./language";

export class GifSizeError extends Error {}
export type Format = "mp4" | "gif" | "png";
const video: VideoEncoderConfig = {
  codec: "avc1.420028",
  width: 864,
  height: 1080,
  framerate: 24,
  bitrate: 4_000_000,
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

export async function encode(
  film: Recap,
  lang: Language,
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
  await logo.decode();
  signal.throwIfAborted();
  if (format === "png") {
    draw(canvas, film, lang, logo, duration);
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
      draw(canvas, film, lang, logo, i / fps);
      if (gif) {
        const { data } = ctx.getImageData(0, 0, width, height);
        const palette = quantize(data, 64);
        gif.writeFrame(applyPalette(data, palette), width, height, {
          palette,
          delay: 1000 / fps,
          repeat: 0,
        });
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
