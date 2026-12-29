import { count, fmt, months, plural, rangeName } from "../labels";
import { allocate, disc, type Light, type Lights, noise, settle } from "../lights";
import { coral, ease, grounds, mix, stage } from "../pen";
import { type Head, lightKey, type Plate, scaleFor, small, type } from "./shared";

// The year as one disc. Used for the opening, the static card and the end of every film.
export function total(
  card: { total: number; days: number; streak: number },
  one: string,
  options: { copy?: string; stats?: boolean } = {},
): Plate {
  return {
    key: options.stats ? "end" : "total",
    ground: grounds.abyss,
    build(pen, n) {
      const { frame, k, left, width, top, bottom, ground } = pen;
      const column = frame.wide ? width * 0.46 : width;
      const head = pen.column(
        [
          type.hero(pen, fmt(card.total), 262),
          type.title(pen, count(card.total, one, false), 50),
          ...type.copy(pen, options.copy),
        ],
        column,
      );
      const stats = [
        [fmt(card.days), plural(card.days, "active day")],
        [fmt(card.streak), `${plural(card.streak, "day")}, longest streak`],
      ].map(([value, label]) =>
        pen.column(
          [
            type.hero(pen, value, 118, 0.4),
            { ...small(pen), text: label, size: 38 * k, gap: 24 * k, at: 0.5 },
          ],
          column * 0.47,
        ),
      );
      const foot = options.stats ? stats[0].height + 70 * k : 0;
      const headY = frame.wide ? (top + bottom - foot - head.height) / 2 : bottom - foot - head.height;
      const area = frame.wide
        ? {
            // The caption under the disc ends on the last line.
            x: left + column + width * 0.29,
            y: (top - 24 + bottom - 56 * k) / 2,
            r: Math.min(width * 0.25, (bottom - 56 * k - top + 24) / 2),
          }
        : {
            x: frame.w / 2,
            y: (top + headY) / 2 - 38,
            r: Math.min(width * 0.47, (headY - top - 130) / 2),
          };
      return {
        lights: disc(n, area.x, area.y, area.r, (rim) =>
          rim < 0.62
            ? mix(ground.ink, ground.glow, rim / 0.62)
            : mix(ground.glow, ground.deep, (rim - 0.62) / 0.38),
        ),
        words(beat) {
          head.draw(left, headY, beat);
          if (options.stats)
            stats.forEach((s, i) => {
              s.draw(left + i * column * 0.5, headY + head.height + 70 * k, beat);
            });
        },
        draw(beat) {
          pen.text(lightKey(card.total, one), area.x, area.y + area.r + 56 * k, {
            ...small(pen),
            align: "center",
            alpha: stage(beat, 0.6),
          });
        },
      };
    },
  };
}

type Peak = { start: number; end: number; value: number };
export const windowDays = 14;
export function rolling(days: number[]): { values: number[]; peak: Peak } {
  let sum = 0;
  const values = days.map((n, i) => {
    sum += n - (days[i - windowDays] ?? 0);
    return sum;
  });
  // Counts only grow until the first full window, so skipping the partial ones loses no peak.
  const value = Math.max(...values),
    end = values.indexOf(value, Math.min(windowDays, days.length) - 1);
  return { values, peak: { start: Math.max(0, end - windowDays + 1), end, value } };
}
const monthStarts = (year: number) =>
  months.map((_, i) => (Date.UTC(year, i, 1) - Date.UTC(year, 0, 1)) / 86400000);

// The waveform. Its crest is the exact count for the two weeks ending on each date.
export function swell(year: number, days: number[], one: string, head: Head): Plate {
  return {
    key: "swell",
    ground: grounds.twilight,
    build(pen, n, unit) {
      const { frame, k, left, width, top, bottom, ground } = pen;
      const { values, peak } = rolling(days);
      const words = pen.column(head(pen), frame.wide ? width * 0.62 : width);
      const base = bottom - 52 * k;
      // The ring around a peak on the first or last day stays in line with the text.
      const ring = 16 * k,
        x = (day: number) => left + ring + ((day + 0.5) * (width - 2 * ring)) / days.length;
      const px = x(peak.end),
        side = px > frame.w * 0.62 ? "right" : px < frame.w * 0.38 ? "left" : "center",
        tx =
          side === "right"
            ? Math.min(px + 14, pen.right)
            : side === "left"
              ? Math.max(px - 14, left)
              : px;
      const label = { text: count(peak.value, one), size: 48 * k, weight: 750 },
        dates = { ...small(pen), text: rangeName(year, peak.start, peak.end) };
      const lines = scaleFor(peak.value),
        away = px < frame.w / 2 ? pen.right : left;
      // With a late peak, landscape art can raise the wave beside the caption. That needs the peak
      // label, the scale and every crest under the caption to stay clear of it.
      const raised = top + 215 * k;
      const beside = () => {
        const wide = Math.max(pen.measure(label.text, label), pen.measure(dates.text, dates)),
          start = side === "right" ? tx - wide : side === "left" ? tx : tx - wide / 2,
          edge = left + words.width + 24 * k,
          at = (v: number) => base - ((base - raised) * v) / peak.value;
        const under = Math.max(0, ...values.filter((_, d) => x(d) < edge));
        const highest = Math.min(
          at(under),
          at(lines[lines.length - 1]) - 40 * k,
          start < edge ? raised - 158 * k : base,
        );
        return highest > top + words.height + 24 * k;
      };
      const crest =
        frame.wide && peak.end / days.length > 0.6 && beside() ? raised : top + words.height + 210 * k;
      const height = Math.max(200, base - crest);
      const y = (v: number) => base - (height * v) / peak.value;
      const contours = Array.from({ length: 15 }, (_, i) => {
        const depth = i / 15;
        return {
          line: values.map((v, d) => [x(d), y(v * (1 - depth))] as const),
          color:
            depth < 0.3
              ? mix(ground.ink, ground.glow, depth / 0.3)
              : mix(ground.glow, ground.deep, (depth - 0.3) / 0.7),
          width: i ? 2.2 : 6,
          alpha: i ? 0.8 - depth * 0.45 : 1,
        };
      });
      const lights: Lights = [];
      allocate(days, unit, n).forEach((c, d) => {
        for (let j = 0; j < c; j++) {
          const depth = (j + noise(lights.length)) / c;
          lights.push({
            x: x(d + noise(lights.length, 3) - 0.5),
            y: base - (base - y(values[d])) * depth,
            r: 2.6 * (frame.wide ? 0.8 : 1),
            color: mix(ground.glow, ground.ink, depth),
            alpha: 0.35 + 0.65 * depth,
          });
        }
      });
      const py = y(peak.value);
      return {
        lights: settle(lights, n),
        words(beat) {
          words.draw(left, top, beat);
          lines.forEach((v, i) => {
            pen.text(
              i === lines.length - 1 ? `${count(v, one)} in ${windowDays} days` : fmt(v),
              away,
              y(v) - 12 * k,
              {
                ...small(pen),
                align: px < frame.w / 2 ? "right" : "left",
                size: 33 * k,
                alpha: stage(beat, 0.3),
                halo: true,
              },
            );
          });
        },
        draw(beat) {
          const axis = stage(beat, 0.3);
          for (const v of lines) {
            pen.path(
              [
                [left, y(v)],
                [pen.right, y(v)],
              ],
              ground.line,
              2,
              axis,
              [3, 11],
            );
          }
          pen.uncover(ease((beat - 0.25) / 0.6), () => {
            for (const c of [...contours].reverse()) pen.path(c.line, c.color, c.width, c.alpha);
          });
          monthStarts(year).forEach((d, i, starts) => {
            pen.text(months[i], x((d + (starts[i + 1] ?? days.length) - 1) / 2), bottom, {
              ...small(pen),
              size: 34 * k,
              align: "center",
              alpha: axis,
            });
          });
          const a = stage(beat, 0.75);
          pen.path(
            [
              [px, py - 18 * k],
              [px, py - 62 * k],
            ],
            ground.ink,
            3,
            a,
          );
          pen.dot(px, py, 13 * k, ground.bg, a);
          pen.dot(px, py, 13 * k, ground.ink, a, 5 * k);
          pen.text(label.text, tx, py - 118 * k, { ...label, align: side, alpha: a });
          pen.text(dates.text, tx, py - 78 * k, { ...dates, align: side, alpha: a });
        },
      };
    },
  };
}

// A contribution grid with a row per month, so a tile can be read as a date without a tooltip.
export function calendar(
  year: number,
  days: number[],
  one: string,
  head: Head,
  run?: { start: number; end: number; length: number },
): Plate {
  return {
    key: run ? "streak" : "days",
    ground: grounds.twilight,
    build(pen, n, unit) {
      const { frame, k, left, right, width, top, bottom, ground } = pen;
      const words = pen.column(head(pen), frame.wide ? width * 0.27 : width);
      const gx = frame.wide ? left + width * 0.31 : left;
      // Both calendar scenes reserve the same heading, so the grid never moves between them.
      const reserve = (frame.film ? 310 : 440) * k;
      const gy = frame.wide ? top + 10 : top + Math.max(words.height, reserve) + 100 * k;
      const label = 84 * k + (frame.wide ? 14 : 0),
        cell = (right - gx - label) / 31;
      const row = Math.min((bottom - 44 * k - gy) / 12, cell * 3.4);
      const high = Math.max(...days);
      const starts = monthStarts(year);
      const tile = { w: cell * 0.84, h: row * 0.84 };
      const at = (d: number) => {
        let m = 11;
        while (starts[m] > d) m--;
        return { x: gx + label + (d - starts[m]) * cell, y: gy + m * row, m };
      };
      const lit = (d: number) => !run || (d >= run.start && d <= run.end);
      const shade = (v: number) => {
        const t = high > 1 ? (v - 1) / (high - 1) : 1;
        return t < 0.5 ? mix("#2f6fe4", ground.glow, t * 2) : mix(ground.glow, ground.ink, t * 2 - 1);
      };
      const speck = (x: number, y: number, alpha: number) => {
        const size = tile.w * 0.3;
        pen.rect(x + (tile.w - size) / 2, y + (tile.h - size) / 2, size, size, ground.line, alpha);
      };
      const lights: Lights = [];
      allocate(days, unit, n).forEach((c, d) => {
        const p = at(d);
        for (let j = 0; j < c; j++)
          lights.push({
            x: p.x + tile.w * (0.15 + 0.7 * noise(lights.length, 4)),
            y: p.y + tile.h * (0.12 + 0.76 * noise(lights.length, 5)),
            r: 2.4,
            color: run && lit(d) ? coral : shade(days[d]),
            alpha: 0,
          });
      });
      return {
        lights: settle(lights, n),
        words: (beat) => words.draw(left, frame.wide ? (top + bottom - words.height) / 2 : top, beat),
        draw(beat, { day, joined }) {
          const a = joined ? 1 : stage(beat, 0.25);
          months.forEach((name, m) => {
            pen.text(name, gx, gy + m * row + tile.h / 2 + 11 * k, {
              ...small(pen),
              size: 34 * k + (frame.wide ? 3 : 0),
              alpha: a,
            });
          });
          days.forEach((v, d) => {
            const p = at(d);
            if (!v) {
              speck(p.x, p.y, a);
              return;
            }
            if (!run) {
              // The year fills in from its first day to its last.
              pen.rect(
                p.x,
                p.y,
                tile.w,
                tile.h,
                shade(v),
                stage(beat, 0.3 + (0.45 * d) / days.length, 0.2),
              );
              return;
            }
            const dim = joined ? stage(beat, 0.1, 0.4) : 1;
            pen.rect(p.x, p.y, tile.w, tile.h, mix(shade(v), "#2039a6", dim), a);
            if (lit(d))
              pen.rect(
                p.x,
                p.y,
                tile.w,
                tile.h,
                coral,
                stage(beat, 0.4 + (0.35 * (d - run.start)) / run.length, 0.2),
              );
          });
          for (const d of [1, 5, 10, 15, 20, 25, 30])
            pen.text(String(d), gx + label + (d - 1) * cell + tile.w / 2, gy + 12 * row + 34 * k, {
              ...small(pen),
              size: 33 * k,
              align: "center",
              alpha: a,
            });
          const key = run ? (joined ? 1 - stage(beat, 0, 0.2) : 0) : a;
          if (key) {
            const y = gy - 28 * k,
              size = 26 * k,
              most = high > 1 ? `${fmt(high)} ${one}s in a day` : one,
              style = { ...small(pen), size: 33 * k, alpha: key };
            const x = gx + label;
            speck(x, y - 11 * k - tile.h / 2, key);
            pen.text("No record", x + tile.w + 10 * k, y, style);
            const from = x + tile.w + 10 * k + pen.measure("No record", style) + 44 * k;
            pen.text("1", from, y, style);
            const steps = high > 1 ? 5 : 1;
            for (let i = 0; i < steps; i++)
              pen.rect(
                from + (30 + i * 32) * k,
                y - 24 * k,
                size,
                size,
                shade(1 + ((high - 1) * i) / 4),
                key,
              );
            const after = from + (42 + steps * 32) * k;
            pen.text(most, after, y, { ...style, max: right - after });
          }
          if (day !== undefined) {
            const p = at(day),
              { ctx } = pen;
            ctx.strokeStyle = ground.ink;
            ctx.lineWidth = 5;
            ctx.strokeRect(p.x - 4, p.y - 4, tile.w + 8, tile.h + 8);
          }
        },
        pick(x, y) {
          const m = Math.floor((y - gy) / row),
            d = Math.floor((x - gx - label) / cell);
          if (m < 0 || m > 11 || d < 0) return;
          const index = starts[m] + d;
          return index < (starts[m + 1] ?? days.length) ? index : undefined;
        },
      };
    },
  };
}

// Without dates, an active day is only one tile. The order carries no information.
export function tiles(value: number, of: number, head: Head, note: string, chain = false): Plate {
  return {
    key: chain ? "streak" : "days",
    ground: grounds.twilight,
    build(pen, n) {
      const { frame, k, left, right, width, top, bottom, ground } = pen;
      const words = pen.column(head(pen), frame.wide ? width * 0.4 : width);
      const gx = frame.wide ? left + width * 0.44 : left,
        gy = frame.wide ? top : top + words.height + 84 * k,
        w = right - gx,
        h = bottom - 70 * k - gy;
      const cols =
        chain && of <= 10
          ? Math.max(of, 5)
          : Math.max(5, Math.ceil(Math.sqrt((of * w) / Math.max(h, 1))));
      const step = Math.min(w / cols, h / Math.ceil(of / cols));
      const y0 = chain ? gy + (h - step * Math.ceil(of / cols)) / 2 : gy;
      const at = (i: number) => [
        gx + ((i % cols) + 0.5) * step,
        y0 + (Math.floor(i / cols) + 0.5) * step,
      ];
      const color = chain ? coral : ground.glow;
      return {
        lights: Array.from({ length: n }, (_, i): Light => {
          const [x, y] = at(i % value);
          const a = i * 2.4,
            r = step * 0.36 * Math.sqrt((Math.floor(i / value) + 0.5) / Math.max(1, n / value));
          return {
            x: x + Math.cos(a) * r,
            y: y + Math.sin(a) * r,
            r: Math.min(6, step * 0.09),
            color,
            alpha: 0,
          };
        }),
        words: (beat) => words.draw(left, top, beat),
        draw(beat) {
          const a = stage(beat, 0.2);
          if (chain)
            for (let i = 0; i < of - 1; i++)
              if ((i + 1) % cols) {
                const [x, y] = at(i);
                pen.rect(x, y - step * 0.04, step, step * 0.08, color, stage(beat, 0.5));
              }
          for (let i = 0; i < of; i++) {
            const [x, y] = at(i);
            if (i < value) pen.dot(x, y, step * 0.41, color, stage(beat, 0.3 + (0.45 * i) / value));
            else pen.dot(x, y, step * 0.14, ground.line, a);
          }
          pen.text(note, gx, bottom, { ...small(pen), alpha: a });
        },
      };
    },
  };
}
