import { fmt, months } from "../labels";
import { allocate, type Lights, noise, settle } from "../lights";
import { coral, ease, type Ground, grounds, series, stage } from "../pen";
import type { Row } from "../stats";
import { type Head, type Plate, scaleFor, small } from "./shared";

// Running totals by month. A line ends at the model's count for the year.
export function trajectories(
  data: { rows: Row[]; monthly: number[][] },
  head: Head,
  otherNote?: string,
): Plate {
  return {
    key: "models",
    ground: grounds.abyss,
    build(pen, n, unit) {
      const { frame, k, left, right, width, top, bottom, ground } = pen;
      const words = pen.column(head(pen), frame.wide ? width * 0.7 : width);
      const base = bottom - 54 * k - (otherNote ? 64 * k : 0),
        roof = top + words.height + 90 * k;
      const x1 = right - 336 * k,
        w = x1;
      const until = Math.max(...data.monthly.map((m) => m.findLastIndex((v) => v > 0))) + 1;
      const high = Math.max(...data.rows.map((r) => r[1]));
      const x = (month: number) => left + ((w - left) * month) / until,
        y = (v: number) => base - ((base - roof) * v) / high;
      const lines = data.monthly.map((m) => {
        let sum = 0;
        return [0, ...m.slice(0, until)].map((v, i) => {
          sum += v;
          return [x(i), y(sum)] as const;
        });
      });
      const lights: Lights = [];
      const split = allocate(data.monthly.flat(), unit, n);
      split.forEach((c, i) => {
        const model = Math.floor(i / 12),
          m = i % 12;
        const a = lines[model][m],
          b = lines[model][m + 1];
        if (!b) return;
        for (let j = 0; j < c; j++) {
          const t = (j + 0.5) / c,
            drop = noise(lights.length) ** 2;
          const py = a[1] + (b[1] - a[1]) * t;
          lights.push({
            x: a[0] + (b[0] - a[0]) * t,
            y: py + (base - py) * drop * 0.55,
            r: 2.8,
            color: series[model],
            alpha: 0.9 - drop * 0.75,
          });
        }
      });
      // Keep end labels apart, then join a moved label to its line.
      const gap = 124 * k;
      const ends = data.rows
        .map(([name, v], i) => ({ name, v, i, y: y(v), at: y(v) }))
        .sort((a, b) => a.y - b.y);
      ends.forEach((e, i) => {
        if (i) e.at = Math.max(e.at, ends[i - 1].at + gap);
      });
      const over = Math.max(0, (ends.at(-1)?.at ?? 0) + 30 * k - base);
      for (let i = ends.length - 1; i >= 0; i--)
        ends[i].at = Math.min(
          ends[i].at - (i === ends.length - 1 ? over : 0),
          (ends[i + 1]?.at ?? Infinity) - gap,
        );
      const highest = scaleFor(high).at(-1);
      return {
        lights: settle(lights, n),
        words: (beat) => words.draw(left, top, beat),
        draw(beat) {
          const a = stage(beat, 0.25);
          for (const v of scaleFor(high)) {
            pen.path(
              [
                [left, y(v)],
                [w, y(v)],
              ],
              ground.line,
              2,
              a,
              [3, 11],
            );
            pen.text(`${fmt(v)}${v === highest ? " so far" : ""}`, left, y(v) - 12 * k, {
              ...small(pen),
              size: 33 * k,
              alpha: a,
            });
          }
          for (let m = 0; m < until; m++)
            if (until < 7 || m % 2 === 0)
              pen.text(months[m], x(m), base + 48 * k, { ...small(pen), size: 34 * k, alpha: a });
          pen.uncover((x1 / frame.w) * ease((beat - 0.25) / 0.6), () => {
            for (const [i, line] of [...lines.entries()].reverse()) {
              pen.path(line, ground.bg, 16);
              pen.path(line, series[i], 9);
            }
          });
          const b = stage(beat, 0.65);
          for (const e of ends) {
            pen.path(
              [
                [x1, e.y],
                [x1 + 34 * k, e.at],
              ],
              series[e.i],
              4,
              b,
            );
            pen.dot(x1, e.y, 13 * k, series[e.i], b);
            pen.text(e.name, x1 + 48 * k, e.at - 2, {
              size: 46 * k,
              weight: 750,
              max: right - x1 - 48 * k,
              alpha: b,
            });
            pen.text(fmt(e.v), x1 + 48 * k, e.at + 46 * k, { ...small(pen), size: 40 * k, alpha: b });
          }
          if (otherNote) pen.text(otherNote, left, bottom + 6, { ...small(pen), max: width, alpha: b });
        },
      };
    },
  };
}

// Rows of whole lights on one shared scale.
export function rows(
  key: string,
  ground: Ground,
  data: Row[],
  head: Head,
  note?: string,
  color: (i: number) => string = (i) => (i ? ground.glow : coral),
): Plate {
  return {
    key,
    ground,
    build(pen, n, unit) {
      const { frame, k, left, right, width, top, bottom } = pen;
      const words = pen.column(head(pen), frame.wide ? width * 0.36 : width);
      const gx = frame.wide ? left + width * 0.42 : left,
        gy = frame.wide ? top - 10 : top + words.height + 70 * k,
        w = right - gx;
      const end = bottom - (note ? 74 * k : 0);
      const row = Math.min((end - gy) / data.length, (frame.wide ? 260 : 210) * k + 20),
        // A crowded list shrinks its names before its bars.
        name = Math.min(50 * k, row * 0.56),
        bar = Math.min(row - name * 1.52, 92 * k);
      const high = Math.max(...data.map((r) => r[1]), 1);
      const most = Math.max(1, high / unit);
      const thick = Math.max(1, Math.round(bar / Math.min(30, Math.sqrt((w * bar) / most))));
      const cols = Math.max(Math.ceil(most / thick), 12),
        step = Math.min(w / cols, 40);
      const lights: Lights = [];
      allocate(
        data.map((r) => r[1]),
        unit,
        n,
      ).forEach((c, i) => {
        for (let j = 0; j < c; j++)
          lights.push({
            x: gx + (Math.floor(j / thick) + 0.5) * step,
            y: gy + i * row + name * 1.28 + ((j % thick) + 0.5) * (bar / thick),
            r: Math.min(step, bar / thick) * 0.42,
            color: color(i),
            alpha: 1,
          });
      });
      return {
        lights: settle(lights, n),
        words: (beat) => words.draw(left, frame.wide ? (top + bottom - words.height) / 2 : top, beat),
        draw(beat) {
          data.forEach(([label, v], i) => {
            const a = stage(beat, 0.25 + (0.3 * i) / data.length),
              y = gy + i * row + name * 0.86;
            pen.text(label, gx, y, { size: name * 0.88, weight: 700, max: w * 0.74, alpha: a });
            pen.text(fmt(v), right, y, {
              size: name * 0.88,
              weight: 600,
              align: "right",
              color: ground.soft,
              alpha: a,
            });
          });
          if (note) pen.text(note, gx, bottom, { ...small(pen), max: w, alpha: stage(beat, 0.6) });
        },
      };
    },
  };
}

export type Pair = {
  from: string;
  to: string;
  colors: [string, string];
  month: number;
  // Undefined where the report cannot tell the count.
  months: [number | undefined, number | undefined][];
  note?: string;
};
// The first change of monthly leader, with both contenders shown for every month.
export function crossing(data: Pair, head: Head): Plate {
  return {
    key: "shift",
    ground: grounds.abyss,
    build(pen, n, unit) {
      const { frame, k, left, right, width, top, bottom, ground } = pen;
      const words = pen.column(head(pen), frame.wide ? width * 0.34 : width);
      const gx = frame.wide ? left + width * 0.4 : left,
        w = right - gx,
        legend = 64 * k;
      const flat = data.months.flat().map((v) => v ?? 0);
      const base = bottom - (data.note ? 106 : 50) * k,
        axis = base + 50 * k,
        roof = (frame.wide ? top : top + words.height + 70 * k) + legend + 50 * k;
      const high = Math.max(...flat);
      const cell = w / 12,
        bar = cell * 0.38;
      const tall = (v: number) => ((base - roof) * v) / high;
      const spacing = Math.sqrt((bar * (base - roof)) / high),
        wide = Math.max(1, Math.round(bar / spacing));
      const x = (m: number, side: number) => gx + m * cell + cell * 0.09 + side * (bar + cell * 0.06);
      const lights: Lights = [];
      allocate(flat, unit, n).forEach((c, i) => {
        const m = Math.floor(i / 2),
          rowsUp = Math.ceil(c / wide);
        for (let j = 0; j < c; j++)
          lights.push({
            x: x(m, i % 2) + ((j % wide) + 0.5) * (bar / wide),
            y: base - ((Math.floor(j / wide) + 0.5) * tall(flat[i])) / rowsUp,
            r: Math.min(bar / wide, spacing) * 0.44,
            color: data.colors[i % 2],
            alpha: 1,
          });
      });
      const most = scaleFor(high).at(-1);
      return {
        lights: settle(lights, n),
        words(beat) {
          words.draw(left, frame.wide ? (top + bottom - words.height) / 2 : top, beat);
          for (const v of scaleFor(high))
            pen.text(`${fmt(v)}${v === most ? " in a month" : ""}`, gx, base - tall(v) - 10 * k, {
              ...small(pen),
              size: 32 * k,
              halo: true,
              alpha: stage(beat, 0.25),
            });
        },
        draw(beat) {
          const a = stage(beat, 0.25);
          for (const v of scaleFor(high))
            pen.path(
              [
                [gx, base - tall(v)],
                [right, base - tall(v)],
              ],
              ground.line,
              2,
              a,
              [3, 11],
            );
          const mx = gx + data.month * cell;
          pen.rect(mx, roof - 30 * k, cell, base - roof + 30 * k, ground.line, 0.75 * stage(beat, 0.5));
          data.months.forEach((pair, m) => {
            pair.forEach((v, side) => {
              if (v === undefined) {
                pen.text("?", x(m, side) + bar / 2, base - 8 * k, {
                  size: 34 * k,
                  weight: 750,
                  align: "center",
                  color: data.colors[side],
                  alpha: a,
                });
                return;
              }
              pen.rect(
                x(m, side),
                base - tall(v),
                bar,
                tall(v),
                data.colors[side],
                0.32 * stage(beat, 0.55),
              );
            });
            const here = m === data.month;
            if (here || frame.wide || Math.abs(m - data.month) % 2 === 0)
              pen.text(months[m], gx + (m + 0.5) * cell, axis, {
                ...small(pen),
                size: 34 * k,
                align: "center",
                color: here ? ground.ink : ground.soft,
                weight: here ? 750 : 550,
                alpha: a,
              });
          });
          if (data.note) pen.text(data.note, gx, bottom + 6, { ...small(pen), max: w, alpha: a });
          let lx = gx;
          const ly = roof - legend - 6 * k;
          [data.from, data.to].forEach((name, i) => {
            pen.dot(lx + 13 * k, ly - 13 * k, 13 * k, data.colors[i], a);
            const style = { size: 40 * k, weight: 700, max: w / 2 - 60 * k };
            pen.text(name, lx + 40 * k, ly, { ...style, alpha: a });
            lx += Math.min(pen.measure(name, style), style.max) + 90 * k;
          });
        },
      };
    },
  };
}
