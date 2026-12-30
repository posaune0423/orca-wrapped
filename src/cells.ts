import { clamp, glide, mix, type Pen, stage } from "./pen";

// A block of ink. In scenes made of days there is one block per calendar day, in date order, so
// the same day can travel from one scene to the next.
export type Cell = {
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  // When it appears in the scene's beat, and the edge it grows from.
  at?: number;
  from?: "left" | "bottom" | "top";
};

export function paint(pen: Pen, cells: Cell[], beat: number) {
  for (const { x, y, w, h, color, at = 0.2, from = "bottom" } of cells) {
    const t = beat >= 1 ? 1 : stage(beat, at, 0.18);
    if (t <= 0 || !w || !h) continue;
    if (from === "left") pen.rect(x, y, w * t, h, color);
    else pen.rect(x, from === "top" ? y : y + h * (1 - t), w, h * t, color);
  }
}
export const travel = 0.5;
export function move(pen: Pen, before: Cell[], after: Cell[], beat: number) {
  const n = after.length;
  for (const [i, b] of after.entries()) {
    const a = before[i],
      t = glide(clamp((beat - (0.12 * i) / n) / (travel - 0.12)));
    const w = a.w + (b.w - a.w) * t,
      h = a.h + (b.h - a.h) * t;
    if (w > 0.05 && h > 0.05)
      pen.rect(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, w, h, mix(a.color, b.color, t));
  }
}
