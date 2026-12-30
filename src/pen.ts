// Type, color and layout primitives shared by the story and every export.
export type Ground = { bg: string; ink: string; soft: string; line: string };
// Flat printing inks. A scene uses one ground and at most three inks on it.
export const inks = {
  black: "#000000",
  white: "#f7f9ff",
  cobalt: "#2b3fe0",
  sky: "#8fb2ff",
  coral: "#ff5a36",
  pink: "#ffb3d1",
  sun: "#ffd23c",
  kelp: "#00594a",
};
const { black, white, cobalt, sky, coral, pink, sun, kelp } = inks;
export const grounds = {
  night: { bg: black, ink: white, soft: "#b9c0d4", line: "#3a4052" },
  paper: { bg: "#e9edf6", ink: black, soft: "#434a5e", line: "#bcc5d8" },
  sun: { bg: sun, ink: black, soft: "#4a3a00", line: "#d9a800" },
  coral: { bg: coral, ink: black, soft: "#2e0a00", line: "#d13d1c" },
  cobalt: { bg: cobalt, ink: white, soft: "#d3daff", line: "#5a6bf0" },
  pink: { bg: pink, ink: black, soft: "#4d1830", line: "#e887af" },
  kelp: { bg: kelp, ink: white, soft: "#bfe3d8", line: "#2b7d6c" },
  lilac: { bg: "#d5c4ff", ink: black, soft: "#33244f", line: "#ab8df0" },
  sky: { bg: "#b9cfff", ink: black, soft: "#25345c", line: "#8aa8ea" },
} satisfies Record<string, Ground>;
// One ink per month, cold in winter and warm in summer, so a date reads without a tooltip.
export const seasons = [
  "#5f7bff",
  sky,
  white,
  pink,
  "#ff7f5f",
  coral,
  "#ff9a2e",
  sun,
  "#ffe58a",
  white,
  sky,
  "#5f7bff",
];

export const clamp = (n: number) => Math.min(1, Math.max(0, n));
export const ease = (t: number) => 1 - (1 - clamp(t)) ** 3;
export const glide = (t: number) => {
  const n = clamp(t);
  return n < 0.5 ? 4 * n ** 3 : 1 - (-2 * n + 2) ** 3 / 2;
};
// Each part of a composition enters once, at its own point in a 0 to 1 beat.
export const stage = (beat: number, at: number, length = 0.25) => ease((beat - at) / length);

const rgb = (hex: string) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
const cache = new Map<string, string>();
export function mix(from: string, to: string, t: number) {
  const step = Math.round(clamp(t) * 32);
  if (step === 0 || from === to) return from;
  if (step === 32) return to;
  const key = from + to + step;
  let color = cache.get(key);
  if (!color) {
    const b = rgb(to);
    color = `#${rgb(from)
      .map((n, i) =>
        Math.round(n + ((b[i] - n) * step) / 32)
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")}`;
    cache.set(key, color);
  }
  return color;
}

export type Frame = {
  w: number;
  h: number;
  wide: boolean;
  film: boolean;
  k: number;
  // Clear space at the sides and below the last line of type.
  side: number;
  foot: number;
};
// The side margin in CSS pixels. `--edge` in style.css follows the same rule for the controls.
export const edge = (width: number) => Math.max(Math.min(48, Math.max(20, width * 0.063)), width / 30);
// Portrait art is 1080 units across. Landscape art is 1000 units high.
export function frameFor(width: number, height: number, film = false): Frame {
  const wide = width > height * 1.15;
  if (wide) {
    // A short window shows the art smaller, so its type takes more units.
    const k = 0.6 * Math.min(1.25, Math.max(1, 560 / height));
    const px = 1000 / height;
    return {
      w: width * px,
      h: 1000,
      wide,
      film,
      k,
      side: edge(width) * px,
      foot: Math.max(48, 28 * px),
    };
  }
  const h = (1080 * height) / width;
  // Short portrait art gives up type size, never the chart. The limit keeps labels near 9 px.
  const k = film ? 1 : Math.min(1, Math.max(h / 1500, 280 / width));
  const px = 1080 / width;
  return {
    w: 1080,
    h,
    wide,
    film,
    k,
    side: film ? 68 : edge(width) * px,
    foot: film ? 130 : Math.max(64, 22 * px),
  };
}

export type Style = {
  size: number;
  weight?: number;
  width?: CanvasFontStretch;
  // Stretches letters upward from the baseline without changing their width.
  tall?: number;
  color?: string;
  align?: CanvasTextAlign;
  max?: number;
  alpha?: number;
};
export type Line = Style & { text: string; wrap?: boolean; gap?: number; at?: number; leading?: number };

export class Pen {
  // Type scale. Landscape art shows more of itself, so its type occupies fewer units.
  readonly k: number;
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
  ground: Ground = grounds.night;
  fade = 1;
  constructor(
    readonly ctx: CanvasRenderingContext2D,
    readonly frame: Frame,
  ) {
    this.k = frame.k;
    this.left = frame.side;
    this.right = frame.w - this.left;
    this.top = frame.wide ? 150 : 40 + 160 * frame.k;
    this.bottom = frame.h - frame.foot;
  }
  get width() {
    return this.right - this.left;
  }
  private font({ size, weight = 500, width = "normal" }: Style) {
    const { ctx } = this;
    ctx.font = `${weight} ${size}px Archivo, "Helvetica Neue", Arial, sans-serif`;
    ctx.fontStretch = width;
    ctx.letterSpacing = `${(size > 160 ? -0.02 : size > 50 ? -0.012 : 0) * size}px`;
  }
  measure(text: string, style: Style) {
    this.font(style);
    return this.ctx.measureText(text).width;
  }
  fit(text: string, style: Style) {
    const width = style.max ? this.measure(text, style) : 0;
    return style.max && width > style.max ? (style.size * style.max) / width : style.size;
  }
  text(text: string, x: number, y: number, style: Style) {
    const alpha = (style.alpha ?? 1) * this.fade;
    if (alpha <= 0) return;
    const { ctx } = this;
    const least = style.size * 0.66,
      size = Math.max(least, this.fit(text, style));
    this.font({ ...style, size });
    if (style.max && size === least)
      while (text.length > 2 && ctx.measureText(text).width > style.max)
        text = `${text.replace(/…$/, "").slice(0, -1)}…`;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = style.color ?? this.ground.ink;
    ctx.textAlign = style.align ?? "left";
    if (style.tall) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1, style.tall);
      ctx.fillText(text, 0, 0);
      ctx.restore();
    } else ctx.fillText(text, x, y);
    ctx.globalAlpha = 1;
  }
  private wrap(text: string, style: Style, width: number) {
    const lines: string[] = [];
    let line = "";
    // A number stays with the word before it and with am or pm, so no date or time breaks.
    for (const word of text.split(/(?<!–) (?![\d–]|[ap]m\b)/)) {
      const next = line ? `${line} ${word}` : word;
      if (line && this.measure(next, style) > width) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    return [...lines, line];
  }
  // The narrowest measure that needs no extra line, so no word is left alone on the last one.
  private balance(text: string, style: Style, width: number) {
    let lines = this.wrap(text, style, width);
    for (let w = width * 0.96; lines.length > 1 && w > width * 0.6; w -= width * 0.04) {
      const next = this.wrap(text, style, w);
      if (next.length > lines.length || next.some((line) => this.measure(line, style) > w)) break;
      lines = next;
    }
    return lines;
  }
  // A measured column of type. Heights are known before anything is drawn.
  column(items: Line[], width: number) {
    let y = 0;
    const lines = items.flatMap((item) => {
      const size = item.wrap ? item.size : this.fit(item.text, { ...item, max: item.max ?? width });
      const style = { ...item, size, max: item.wrap ? width : (item.max ?? width) };
      const leading = size * (item.leading ?? (item.wrap ? 1.28 : 1));
      y += item.gap ?? 0;
      return (item.wrap ? this.balance(item.text, style, width) : [item.text]).map((text, i) => {
        y += i ? leading : size * (size > 90 ? 0.74 : 0.8);
        return { text, y, style };
      });
    });
    const height = y;
    return {
      height,
      width: Math.max(0, ...lines.map((line) => this.measure(line.text, line.style))),
      draw: (x: number, top: number, beat: number) => {
        for (const line of lines)
          this.text(line.text, x, top + line.y, {
            ...line.style,
            alpha: (line.style.alpha ?? 1) * stage(beat, line.style.at ?? 0.15),
          });
      },
    };
  }
  rect(x: number, y: number, w: number, h: number, color: string, alpha = 1) {
    const { ctx } = this;
    ctx.globalAlpha = alpha * this.fade;
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
    ctx.globalAlpha = 1;
  }
  // The height of capitals and digits at a size.
  cap(style: Style) {
    this.font(style);
    return this.ctx.measureText("H").actualBoundingBoxAscent;
  }
  // How far a word reaches below its baseline.
  drop(text: string, style: Style) {
    this.font(style);
    return Math.max(0, this.ctx.measureText(text).actualBoundingBoxDescent);
  }
  shape(points: readonly (readonly [number, number])[], color: string, alpha = 1) {
    const { ctx } = this;
    ctx.globalAlpha = alpha * this.fade;
    ctx.fillStyle = color;
    ctx.beginPath();
    for (const [x, y] of points) ctx.lineTo(x, y);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}
