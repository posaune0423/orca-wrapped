import { fmt } from "../labels";
import { type Lights, unitFor } from "../lights";
import type { Ground, Line, Pen } from "../pen";

// A plate composes one insight for any frame. The story and the exports share them.
export type Scene = {
  lights: Lights;
  // Type sits above the lights. Everything else sits below them.
  words: (beat: number) => void;
  draw: (beat: number, state: State) => void;
  pick?: (x: number, y: number) => number | undefined;
};
export type State = { day?: number; joined?: boolean };
export type Plate = {
  key: string;
  ground: Ground;
  build: (pen: Pen, lights: number, unit: number) => Scene;
};
// Type depends on the frame, so a heading is written once the pen is known.
export type Head = (pen: Pen) => Line[];

export const type = {
  hero: (pen: Pen, text: string, size = 250, at = 0.25): Line => ({
    text,
    size: size * pen.k,
    weight: 850,
    expanded: true,
    at,
  }),
  title: (pen: Pen, text: string, gap = 34): Line => ({
    text,
    size: 66 * pen.k,
    weight: 700,
    wrap: true,
    leading: 1.12,
    gap: gap * pen.k,
    at: 0.32,
  }),
  copy: (pen: Pen, text: string | undefined): Line[] =>
    text
      ? [
          {
            text,
            size: 40 * pen.k,
            weight: 450,
            wrap: true,
            gap: 34 * pen.k,
            color: pen.ground.soft,
            at: 0.42,
          },
        ]
      : [],
};
export const small = (pen: Pen) => ({ size: 34 * pen.k, weight: 550, color: pen.ground.soft });
export const lightKey = (total: number, one: string) => {
  const unit = unitFor(total);
  return unit === 1 ? `One light per ${one}` : `One light is about ${fmt(unit)} ${one}s`;
};
// Round gridline values below the largest one.
export function scaleFor(high: number) {
  const base = 10 ** Math.floor(Math.log10(Math.max(1, high)));
  const step =
    [5, 2, 1, 0.5, 0.2].map((n) => n * base).find((n) => high / n >= 2 && n % 1 === 0) ?? high;
  const lines: number[] = [];
  for (let v = step; v <= high; v += step) lines.push(v);
  return lines;
}

export const heading =
  (text: { hero?: string; title?: string; copy?: string }): Head =>
  (pen) => [
    ...(text.hero ? [type.hero(pen, text.hero)] : []),
    ...(text.title ? [type.title(pen, text.title, text.hero ? 50 : 0)] : []),
    ...type.copy(pen, text.copy),
  ];
