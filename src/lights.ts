import { clamp, glide, mix, type Pen } from "./pen";

// One light stands for one prompt (or a stated number of prompts in large years).
// The same lights move between scenes, so every regrouping starts from the last one.
export type Light = { x: number; y: number; r: number; color: string; alpha: number };
export type Lights = Light[];
const limit = 3600;
export function unitFor(total: number) {
  for (let scale = 1; ; scale *= 10)
    for (const step of [1, 2, 5]) if (total / (step * scale) <= limit) return step * scale;
}
export const lightsFor = (total: number) => Math.max(1, Math.round(total / unitFor(total)));

// Split whole lights between groups without gaining or losing any.
export function allocate(values: number[], unit: number, count: number) {
  const sum = values.reduce((a, b) => a + b, 0);
  const share = Math.min(count, Math.round(sum / unit)) / (sum || 1);
  const out = values.map((v) => Math.floor(v * share));
  let rest = Math.min(count, Math.round(sum / unit)) - out.reduce((a, b) => a + b, 0);
  const order = values.map((v, i) => [v * share - out[i], i]).sort((a, b) => b[0] - a[0]);
  for (const [, i] of order) if (rest-- > 0) out[i]++;
  return out;
}
export const noise = (i: number, salt = 1) => {
  const n = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return n - Math.floor(n);
};

// Even spacing at any count, so the area of a disc is proportional to its lights.
export function disc(
  count: number,
  cx: number,
  cy: number,
  radius: number,
  paint: (rim: number) => string,
) {
  const r = (radius * 0.76) / Math.sqrt(count);
  return Array.from({ length: count }, (_, i): Light => {
    const rim = Math.sqrt((i + 0.5) / count),
      a = i * Math.PI * (3 - Math.sqrt(5));
    return {
      x: cx + Math.cos(a) * rim * (radius - r),
      y: cy + Math.sin(a) * rim * (radius - r),
      r: Math.min(r, radius * 0.5),
      color: paint(rim),
      alpha: 1,
    };
  });
}
// Lights without a value in a scene wait, unlit, where the visible ones are.
export function settle(lights: Lights, count: number): Lights {
  const last = lights.length;
  return Array.from({ length: count }, (_, i) =>
    i < last ? lights[i] : { ...(lights[i % (last || 1)] ?? hidden), alpha: 0 },
  );
}
const hidden: Light = { x: 540, y: 700, r: 1, color: "#ffffff", alpha: 0 };

export function shine(pen: Pen, from: Lights, to: Lights, beat: number) {
  const { ctx, frame } = pen;
  for (let i = 0; i < to.length; i++) {
    const a = from[i] ?? to[i],
      b = to[i];
    const t = beat >= 1 ? 1 : glide((clamp(beat) * 1.5 - 0.5 * noise(i)) / 0.95);
    // A light that rests inside a solid shape still shows while it travels.
    const alpha = Math.max(a.alpha + (b.alpha - a.alpha) * t, t < 1 ? 0.9 * Math.sin(Math.PI * t) : 0);
    if (alpha < 0.02) continue;
    const x = a.x + (b.x - a.x) * t,
      y = a.y + (b.y - a.y) * t,
      r = a.r + (b.r - a.r) * t;
    // A light sways less near an edge, so it never drifts into the margin.
    const room = Math.min(
      x - r - frame.side,
      frame.w - frame.side - x - r,
      frame.h - frame.foot - y - r,
    );
    const sway = Math.sin(Math.PI * t) * (noise(i, 2) - 0.5) * 2 * Math.min(60, Math.max(0, room));
    ctx.globalAlpha = alpha;
    ctx.fillStyle = mix(a.color, b.color, t);
    ctx.beginPath();
    ctx.arc(x + sway, y + sway * 0.6, r, 0, 7);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}
