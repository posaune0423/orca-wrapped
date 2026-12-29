// Type, color and layout primitives shared by the story and every export.
export type Ground = { bg: string; ink: string; soft: string; line: string; glow: string; deep: string };
const night = { ink: "#eef8ff", soft: "#a9bfe6", line: "#2b3f8c", glow: "#45c8f5" };
export const grounds = {
  abyss: { ...night, bg: "#060b2e", deep: "#2447b8", line: "#22306f" },
  twilight: { ...night, bg: "#0a1550", deep: "#2a57d6" },
  pelagic: {
    ...night,
    bg: "#1a33c4",
    soft: "#cbd8ff",
    line: "#4a62e0",
    glow: "#8fe6ff",
    deep: "#5f7df5",
  },
  coral: {
    bg: "#ff6b55",
    ink: "#0a0f38",
    soft: "#3d1433",
    line: "#d84a3b",
    glow: "#0a0f38",
    deep: "#8f2a3c",
  },
  foam: {
    bg: "#dff4f1",
    ink: "#0a1550",
    soft: "#3b4d85",
    line: "#a9cfd2",
    glow: "#1a33c4",
    deep: "#5f7df5",
  },
} satisfies Record<string, Ground>;
// Fixed order. A color follows one series through a scene and is always labeled by name.
export const series = ["#45c8f5", "#ff6b55", "#ffd95a", "#a98bff"];
export const coral = "#ff6b55";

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
  expanded?: boolean;
  color?: string;
  align?: CanvasTextAlign;
  max?: number;
  alpha?: number;
  halo?: boolean;
};
export type Line = Style & { text: string; wrap?: boolean; gap?: number; at?: number; leading?: number };

export class Pen {
  // Type scale. Landscape art shows more of itself, so its type occupies fewer units.
  readonly k: number;
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
  ground: Ground = grounds.abyss;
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
  private font({ size, weight = 500, expanded = false }: Style) {
    const { ctx } = this;
    ctx.font = `${weight} ${size}px Archivo, "Helvetica Neue", Arial, sans-serif`;
    ctx.fontStretch = expanded ? "expanded" : "normal";
    ctx.letterSpacing = `${(size > 90 ? -0.035 : size > 50 ? -0.02 : 0) * size}px`;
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
    if (style.halo) {
      ctx.strokeStyle = this.ground.bg;
      ctx.lineWidth = size * 0.3;
      ctx.lineJoin = "round";
      ctx.strokeText(text, x, y);
    }
    ctx.fillText(text, x, y);
    ctx.globalAlpha = 1;
  }
  private wrap(text: string, style: Style, width: number) {
    const lines: string[] = [];
    let line = "";
    // A number stays with the word before it, so a date or a range of dates never breaks.
    for (const word of text.split(/(?<!–) (?![\d–])/)) {
      const next = line ? `${line} ${word}` : word;
      if (line && this.measure(next, style) > width) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    return [...lines, line];
  }
  // A measured column of type. Heights are known before anything is drawn.
  column(items: Line[], width: number) {
    let y = 0;
    const lines = items.flatMap((item) => {
      const size = item.wrap ? item.size : this.fit(item.text, { ...item, max: item.max ?? width });
      const style = { ...item, size, max: item.wrap ? width : (item.max ?? width) };
      const leading = size * (item.leading ?? (item.wrap ? 1.28 : 1));
      y += item.gap ?? 0;
      return (item.wrap ? this.wrap(item.text, style, width) : [item.text]).map((text, i) => {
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
  dot(x: number, y: number, r: number, color: string, alpha = 1, ring = 0) {
    const { ctx } = this;
    ctx.globalAlpha = alpha * this.fade;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 7);
    if (ring) {
      ctx.lineWidth = ring;
      ctx.strokeStyle = color;
      ctx.stroke();
    } else {
      ctx.fillStyle = color;
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  path(
    points: readonly (readonly [number, number])[],
    color: string,
    width: number,
    alpha = 1,
    dash: number[] = [],
  ) {
    const { ctx } = this;
    ctx.globalAlpha = alpha * this.fade;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineJoin = ctx.lineCap = "round";
    ctx.setLineDash(dash);
    ctx.beginPath();
    for (const [x, y] of points) ctx.lineTo(x, y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }
  // Uncover data from left to right, following its time axis.
  uncover(share: number, draw: () => void) {
    const { ctx, frame } = this;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, frame.w * clamp(share), frame.h);
    ctx.clip();
    draw();
    ctx.restore();
  }
}
