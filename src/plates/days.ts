import type { Cell } from "../cells";
import { around, type Finding, monthOf } from "../findings";
import { count, dayName, fmt, months } from "../labels";
import { grounds, inks, stage } from "../pen";
import { weekday } from "../stats";
import type { Told } from "../tell";
import { type Box, figure, lay, type Plate, small } from "./shared";

type Of<K extends Finding["kind"]> = Finding & { kind: K };

// The bands of the opening, sorted by size. Both halves of the sheet hold the same amount.
export function half(f: Of<"half">, told: Told): Plate {
  return {
    key: "half",
    ground: grounds.sky,
    build(pen) {
      const { frame, k, ground } = pen,
        { box, words } = lay(pen, told);
      const order = f.days.map((n, day) => ({ n, day })).sort((a, b) => b.n - a.n || a.day - b.day);
      const split = f.sum / f.total,
        parting = 14 * k;
      const side = frame.wide ? box.w * 0.34 : box.w * 0.42,
        sheet: Box = { ...box, x: box.x + side, w: box.w - side };
      const cells: Cell[] = Array(f.days.length);
      let at = 0;
      order.forEach(({ n, day }, i) => {
        const start = (at / f.total) * (sheet.h - parting),
          size = (n / f.total) * (sheet.h - parting);
        at += n;
        cells[day] = {
          x: sheet.x,
          y: sheet.y + start + (i < f.top ? 0 : parting),
          w: sheet.w,
          h: n ? size - Math.min(2.4, size * 0.22) : 0,
          color: i < f.top ? inks.coral : ground.ink,
          at: 0.2 + 0.4 * (at / f.total),
          from: "left",
        };
      });
      const upper = (sheet.h - parting) * split;
      // A short stack gets one line of type at the foot of the page, and the label above makes room.
      const line = 60 * k,
        room = Math.max(line, sheet.h - parting - upper);
      const parts = [
        { n: f.top, y: sheet.y, h: sheet.h - parting - room },
        { n: f.active - f.top, y: sheet.y + sheet.h - room, h: room },
      ];
      return {
        cells,
        focus: { ...sheet, h: upper },
        over(beat) {
          words(beat);
          parts.forEach(({ n, y, h }, i) => {
            const text = fmt(n),
              max = side - 34 * k,
              style = { ...figure(700 * k), max },
              size = Math.min(pen.fit(text, style), (h - 70 * k) / 0.72),
              alpha = stage(beat, 0.5 + i * 0.12);
            if (size < 60 * k) {
              const name = { size: 40 * k, weight: 750, max, alpha };
              pen.text(count(n, "day"), box.x, i ? y + h - 10 * k : y + 36 * k, name);
              return;
            }
            const cap = pen.cap({ ...style, size });
            pen.text(text, box.x, y + cap, { ...figure(size), alpha });
            pen.text(count(n, "day", false), box.x, y + cap + 46 * k, {
              ...small(pen),
              size: 40 * k,
              color: ground.ink,
              alpha,
            });
          });
        },
      };
    },
  };
}

// Seven columns against the daily average of a usual week.
export function week(f: Of<"week">, told: Told, year: number): Plate {
  return {
    key: "week",
    ground: grounds.coral,
    build(pen) {
      const { k, ground } = pen,
        { box, words } = lay(pen, told, { column: 0.36 });
      const days = f.days.slice(f.start, f.end + 1),
        high = Math.max(...days, 1),
        strip = 96 * k,
        axis = 92 * k,
        base = box.y + box.h - strip - axis,
        roof = box.y + 52 * k,
        step = box.w / days.length;
      const tall = (n: number) => ((base - roof) * n) / high;
      const usual = f.median / 7,
        most = Math.max(...f.days),
        tick = box.w / f.days.length;
      const cells = f.days.map((n, day): Cell => {
        const i = day - f.start;
        if (day >= f.start && day <= f.end)
          return {
            x: box.x + i * step,
            y: base - tall(n),
            w: step * 0.9,
            h: tall(n),
            color: ground.ink,
            at: 0.3 + i * 0.05,
          };
        const h = (strip * 0.62 * n) / most;
        return {
          x: box.x + day * tick,
          y: box.y + box.h - 40 * k - h,
          w: tick * 0.7,
          h,
          color: ground.soft,
          at: 0.2,
        };
      });
      const biggest = cells[f.start + days.indexOf(high)];
      return {
        cells,
        focus: { x: biggest.x, y: biggest.y, w: biggest.w, h: biggest.h },
        over(beat) {
          words(beat);
          days.forEach((n, i) => {
            const x = box.x + (i + 0.45) * step,
              a = stage(beat, 0.5 + i * 0.03);
            pen.text(fmt(n), x, base - tall(n) - 16 * k, {
              size: 46 * k,
              weight: 800,
              align: "center",
              max: step,
              alpha: a,
            });
            pen.text(
              ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][weekday(year, f.start + i)],
              x,
              base + 42 * k,
              { ...small(pen), align: "center", max: step, alpha: a },
            );
          });
          const a = stage(beat, 0.7),
            y = base - tall(usual);
          pen.rect(box.x, y - 3 * k, box.w - step * 0.1, 6 * k, inks.white, a);
          const x = box.x + f.start * tick,
            w = Math.max(6, (f.end - f.start + 1) * tick);
          pen.rect(x, box.y + box.h - strip + 2 * k, w, strip - 42 * k, inks.white, 0.9 * a);
          for (const day of [0, f.days.length - 31])
            pen.text(months[monthOf(year, day)], day ? box.x + box.w : box.x, box.y + box.h, {
              ...small(pen),
              align: day ? "right" : "left",
              alpha: a,
            });
          const key = `White line: a usual day, ${usual < 10 ? usual.toFixed(1).replace(/\.0$/, "") : fmt(Math.round(usual))}`;
          pen.text(key, box.x + box.w / 2, box.y + box.h, {
            ...small(pen),
            align: "center",
            max: box.w - 220 * k,
            alpha: a,
          });
        },
      };
    },
  };
}

// The empty stretch is the picture. Two weeks on each side show what stopped and what followed.
export function gap(f: Of<"gap">, told: Told, year: number): Plate {
  return {
    key: "gap",
    ground: grounds.paper,
    build(pen) {
      const { k, ground } = pen,
        { box, words } = lay(pen, told);
      const first = f.start - around,
        last = f.end + around,
        shown = f.days.slice(first, last + 1),
        high = Math.max(...shown);
      const length = f.end - f.start + 1,
        hollow = box.w * 0.4,
        step = (box.w - hollow) / (2 * around),
        base = box.y + box.h - 56 * k,
        roof = box.y + 50 * k;
      const x = (day: number) =>
        day < f.start
          ? box.x + (day - first) * step
          : box.x + around * step + hollow + (day - f.end - 1) * step;
      const cells = f.days.map((n, day): Cell => {
        const h = ((base - roof) * n) / high;
        if (day < first || day > last || (day >= f.start && day <= f.end))
          return { x: box.x + box.w / 2, y: base, w: 0, h: 0, color: ground.ink };
        return {
          x: x(day),
          y: base - h,
          w: step * 0.82,
          h,
          color: day < f.start ? ground.ink : inks.coral,
          at: day < f.start ? 0.2 : 0.65,
        };
      });
      const hole: Box = { x: box.x + around * step, y: roof, w: hollow, h: base - roof };
      const size = Math.min(
          pen.fit(String(length), { ...figure(900 * k), max: hollow * 0.8 }),
          hole.h * 0.9,
        ),
        cap = pen.cap(figure(size));
      return {
        cells,
        focus: hole,
        over(beat) {
          words(beat);
          const a = stage(beat, 0.4, 0.3),
            middle = hole.x + hollow / 2,
            y = hole.y + (hole.h + cap) / 2 - 30 * k;
          pen.rect(hole.x, base, hollow - step * 0.18, 5 * k, ground.ink, a);
          pen.text(String(length), middle, y, { ...figure(size), align: "center", alpha: a });
          pen.text("days", middle, y + 54 * k, {
            ...small(pen),
            size: 44 * k,
            align: "center",
            alpha: a,
          });
          const b = stage(beat, 0.75);
          pen.text(`${dayName(year, first)}: ${fmt(f.before)}`, box.x, box.y + box.h, {
            ...small(pen),
            alpha: b,
          });
          pen.text(`${fmt(f.after)} by ${dayName(year, last)}`, box.x + box.w, box.y + box.h, {
            ...small(pen),
            align: "right",
            alpha: b,
          });
        },
      };
    },
  };
}

// The weekday initials are the bars. Letter height is the average count per calendar day.
export function rhythm(f: Of<"rhythm">, told: Told): Plate {
  return {
    key: "rhythm",
    ground: grounds.cobalt,
    build(pen) {
      const { k, ground } = pen,
        { box, words } = lay(pen, told);
      const base = box.y + box.h - 6 * k,
        roof = box.y + 60 * k,
        step = box.w / 7,
        high = Math.max(...f.means);
      const style = figure(100),
        cap = pen.cap(style);
      const letters = [..."MTWTFSS"].map((text, d) => {
        // Thinner strokes keep the narrow letters open.
        const weight = text === "M" || text === "W" ? 700 : 900,
          size = (100 * step * 0.78) / pen.measure(text, { ...style, weight }),
          height = ((base - roof) * f.means[d]) / high;
        return {
          text,
          weight,
          size: Math.min(size, 330 * k),
          height,
          x: box.x + (d + 0.5) * step,
          color: (f.day === undefined ? d > 4 : d === f.day) ? inks.sun : ground.ink,
          value: f.means[d],
        };
      });
      const top = letters.reduce((a, b) => (b.value > a.value ? b : a));
      return {
        focus: { x: top.x - step / 2, y: base - top.height, w: step, h: top.height },
        over(beat) {
          words(beat);
          letters.forEach(({ text, weight, size, height, x, color, value }, d) => {
            const t = stage(beat, 0.25 + d * 0.05, 0.3);
            if (height * t > 1)
              pen.text(text, x, base, {
                ...figure(size),
                weight,
                tall: (height * t) / ((cap * size) / 100),
                color,
                align: "center",
              });
            pen.text(
              value >= 10 ? fmt(Math.round(value)) : value.toFixed(1),
              x,
              base - height * t - 28 * k,
              {
                size: 40 * k,
                weight: 750,
                align: "center",
                max: step * 0.8,
                alpha: stage(beat, 0.5 + d * 0.03),
              },
            );
          });
        },
      };
    },
  };
}
