import type { Cell } from "../cells";
import { monthOf, monthStarts } from "../findings";
import { count, dayName, fmt, months, plural, rangeName } from "../labels";
import { clamp, grounds, inks, type Pen, seasons, stage } from "../pen";
import { longestRun, sum } from "../stats";
import { type Box, figure, heading, lay, type Plate, small } from "./shared";

// Digits as tall as the sheet allows. In the ground color they are holes in it.
function stencil(pen: Pen, text: string, box: Box, room: number, color: string) {
  const style = { ...figure(1000), max: box.w };
  const size = Math.min(pen.fit(text, style), box.h * 1.2),
    cap = pen.cap({ ...style, size }),
    tall = Math.min(1.9, (box.h * room) / cap);
  const height = cap * tall,
    y = box.y + (box.h + height) / 2;
  return () => pen.text(text, box.x + box.w / 2, y, { ...figure(size), tall, color, align: "center" });
}
// Lays amounts side by side until they fill the sheet, down the page or across it.
function pack(values: number[], box: Box, across: boolean, color: (i: number) => string): Cell[] {
  const total = sum(values),
    room = across ? box.w : box.h;
  let at = 0;
  return values.map((n, i) => {
    const start = (at / total) * room,
      size = (n / total) * room;
    at += n;
    // A thin gap parts two days. It never takes more than a fifth of a band.
    const ink = size - Math.min(2.4, size * 0.2);
    const when = 0.03 + 0.74 * (start / room);
    return across
      ? { x: box.x + start, y: box.y, w: n ? ink : 0, h: box.h, color: color(i), at: when, from: "top" }
      : {
          x: box.x,
          y: box.y + start,
          w: box.w,
          h: n ? ink : 0,
          color: color(i),
          at: when,
          from: "left",
        };
  });
}
// Text under the sheet: one column in portrait, title and copy side by side in landscape.
function foot(pen: Pen, title: string, copy: string) {
  const { frame, k, left, width, bottom } = pen;
  const [line, b] = heading(pen, { title, copy }),
    a = { ...line, size: 78 * k };
  if (frame.wide) {
    const first = pen.column([a], width * 0.42),
      second = pen.column([{ ...b, gap: 0 }], width * 0.5),
      height = Math.max(first.height, second.height);
    return {
      height,
      draw(beat: number) {
        first.draw(left, bottom - height, beat);
        second.draw(left + width * 0.5, bottom - height + 6 * k, beat);
      },
    };
  }
  const all = pen.column([a, { ...b, gap: 26 * k }], width);
  return { height: all.height, draw: (beat: number) => all.draw(left, bottom - all.height, beat) };
}

// The opening. The year prints day by day, and the total appears as the part left unprinted.
export function strata(year: number, days: number[], one: string): Plate {
  const total = sum(days),
    active = days.filter(Boolean).length;
  return {
    key: "total",
    ground: grounds.night,
    pace: 4200,
    build(pen) {
      const { frame, k, left, width, top, ground } = pen,
        across = frame.wide;
      const words = foot(
        pen,
        `${count(total, one, false)} on ${count(active, "active day")}.`,
        `Each band is one day. The thicker the band, the more ${one}s it holds.`,
      );
      const label = across ? 46 * k : 96 * k;
      const box: Box = {
        x: left,
        y: top + 10 * k,
        w: across ? width : width - label,
        h: pen.bottom - words.height - 56 * k - (across ? label : 0) - top,
      };
      const cells = pack(days, box, across, (day) => seasons[monthOf(year, day)]);
      const digits = stencil(
        pen,
        fmt(total),
        { ...box, x: box.x + 26 * k, w: box.w - 52 * k },
        0.62,
        ground.bg,
      );
      const starts = monthStarts(year);
      let free = -Infinity;
      const names = months.flatMap((name, m) => {
        const cell = cells[starts[m]],
          at = across ? cell.x : cell.y,
          size = across ? 74 * k : 38 * k;
        const next = m < 11 ? cells[starts[m + 1]] : undefined;
        const end = next ? (across ? next.x : next.y) : across ? box.x + box.w : box.y + box.h;
        if (at < free || end - at < size * 0.8) return [];
        free = at + size;
        return [{ name, at, when: cell.at ?? 0 }];
      });
      let before = 0;
      const sums = days.map((n) => {
        before += n;
        return before;
      });
      return {
        cells,
        focus: { x: box.x + box.w * 0.4, y: box.y + box.h * 0.4, w: box.w * 0.2, h: box.h * 0.2 },
        over(beat) {
          digits();
          for (const { name, at, when } of names)
            pen.text(
              name,
              across ? at : box.x + box.w + 18 * k,
              across ? box.y + box.h + 38 * k : at + 27 * k,
              {
                ...small(pen),
                alpha: stage(beat, when, 0.1),
              },
            );
          // The count so far, at the edge that is being printed.
          const share = clamp((beat - 0.03) / 0.74),
            fade = Math.min(1, (0.84 - beat) / 0.05);
          if (share > 0 && fade > 0) {
            const seen = share * total,
              day = Math.max(
                0,
                sums.findIndex((n) => n >= seen - 0.001),
              );
            const text = `${dayName(year, day)}: ${fmt(Math.round(seen))}`,
              style = { size: 44 * k, weight: 750, color: ground.ink, alpha: fade };
            if (across) {
              const wide = pen.measure(text, style);
              pen.text(
                text,
                Math.min(box.x + share * box.w + 18 * k, pen.right - wide),
                box.y + 44 * k,
                style,
              );
            } else pen.text(text, box.x, Math.min(box.y + share * box.h + 52 * k, box.y + box.h), style);
          }
          words.draw(clamp((beat - 0.55) / 0.45));
        },
      };
    },
  };
}

type Card = { total: number; days: number; streak: number };
// The anonymous card. Its bands are equal, so they show how many days were active, not which.
export function card(data: Card, one: string, opening = false): Plate {
  return {
    key: opening ? "total" : "end",
    ground: grounds.night,
    build(pen) {
      const { frame, k, left, width, top, bottom, ground } = pen;
      const facts = [
        [fmt(data.days), plural(data.days, "active day")],
        [fmt(data.streak), `${plural(data.streak, "day")} in a row`],
      ].map(([value, name]) =>
        pen.column(
          [
            { ...figure(210 * k), text: value, at: 0.45 },
            { ...small(pen), size: 40 * k, text: name, gap: 24 * k, at: 0.5 },
          ],
          width * 0.46,
        ),
      );
      const height = facts[0].height,
        name = 62 * k;
      const box: Box = { x: left, y: top + 10 * k, w: width, h: bottom - height - 70 * k - name - top };
      const cells = pack(Array<number>(Math.max(1, data.days)).fill(1), box, frame.wide, (i) =>
        data.days > 1 ? seasons[Math.floor((i / data.days) * 12)] : inks.coral,
      );
      const digits = stencil(
        pen,
        fmt(data.total),
        { ...box, x: box.x + 30 * k, w: width - 60 * k },
        0.6,
        ground.bg,
      );
      return {
        focus: { x: box.x, y: box.y + box.h * 0.45, w: box.w, h: box.h * 0.1 },
        over(beat) {
          for (const c of cells) {
            const t = stage(beat, 0.1 + 0.5 * (c.at ?? 0), 0.2);
            pen.rect(
              c.x,
              c.y,
              c.from === "left" ? c.w * t : c.w,
              c.from === "left" ? c.h : c.h * t,
              c.color,
            );
          }
          digits();
          pen.text(
            `${count(data.total, one, false)}. One equal band per active day, in no order`,
            left,
            box.y + box.h + 50 * k,
            { ...small(pen), max: width, alpha: stage(beat, 0.5) },
          );
          facts.forEach((f, i) => {
            f.draw(left + i * width * 0.5, bottom - height, beat);
          });
        },
      };
    },
  };
}

// A count of days without dates: one bar per day, and hairlines for the rest.
export function bars(key: "days" | "streak", value: number, of: number, note: string): Plate {
  return {
    key,
    ground: key === "days" ? grounds.sun : grounds.cobalt,
    build(pen) {
      const { frame, ground } = pen;
      const { box, words } = lay(pen, {
        hero: fmt(value),
        title: key === "days" ? plural(value, "active day") : `${plural(value, "day")} in a row`,
        note,
      });
      const across = !frame.wide,
        step = (across ? box.h : box.w) / of;
      return {
        focus: { ...box, ...(across ? { h: step * value } : { w: step * value }) },
        over(beat) {
          for (let i = 0; i < of; i++) {
            const t = stage(beat, 0.25 + (0.5 * i) / of, 0.2),
              ink = i < value ? step * 0.8 : Math.min(2, step * 0.3);
            const color = i < value ? (key === "days" ? ground.ink : inks.sun) : ground.line;
            if (across) pen.rect(box.x, box.y + i * step, box.w * t, ink, color);
            else pen.rect(box.x + i * step, box.y, ink, box.h * t, color);
          }
          words(beat);
        },
      };
    },
  };
}

// Every date on one sheet, a row per month. Bars share one scale.
export function calendar(year: number, days: number[], one: string, voice = "Your"): Plate {
  const high = Math.max(...days),
    peak = days.indexOf(high),
    tied = days.filter((n) => n === high).length,
    run = longestRun(days);
  return {
    key: "days",
    ground: grounds.paper,
    build(pen) {
      const { k, ground } = pen;
      const { box, words } = lay(
        pen,
        {
          title: `${voice} busiest day was ${dayName(year, peak)}, with ${fmt(high)}.`,
          copy: `${tied > 1 ? `It was the first of ${tied} equal days. ` : ""}${voice} longest streak ran ${count(run.length, "day")}, ${rangeName(year, run.start, run.end)}.`,
          note: `Bar height is the ${one} count. A dot means no record`,
        },
        { column: 0.29 },
      );
      const label = 84 * k,
        gx = box.x + label,
        step = (box.w - label) / 31,
        axis = 40 * k,
        row = (box.h - axis) / 12,
        reach = row * 0.86;
      const starts = monthStarts(year);
      const cells = days.map((n, day): Cell => {
        const m = monthOf(year, day),
          h = n ? Math.max(3, (reach * n) / high) : 0;
        return {
          x: gx + (day - starts[m]) * step,
          y: box.y + (m + 1) * row - h,
          w: step * 0.8,
          h,
          color:
            n === high
              ? inks.coral
              : run.length > 1 && day >= run.start && day <= run.end
                ? inks.cobalt
                : ground.ink,
          at: 0.2 + (0.5 * day) / days.length,
        };
      });
      const c = cells[peak];
      return {
        cells,
        focus: { x: c.x, y: c.y, w: c.w, h: c.h },
        under(beat) {
          const a = stage(beat, 0.2);
          // Rows too low for their own label share one with the next month.
          const every = row * 0.9 < 30 * k ? 2 : 1;
          months.forEach((name, m) => {
            if (m % every) return;
            const y = box.y + (m + 1) * row;
            pen.text(name, box.x, y, {
              ...small(pen),
              size: Math.min(34 * k, row * 0.9 * every),
              alpha: a,
            });
          });
          for (const [day, n] of days.entries())
            if (!n)
              pen.rect(
                cells[day].x + step * 0.28,
                cells[day].y - 4,
                step * 0.24,
                4,
                ground.soft,
                a * 0.55,
              );
          for (const d of [1, 5, 10, 15, 20, 25, 30])
            pen.text(String(d), gx + (d - 0.6) * step, box.y + box.h, {
              ...small(pen),
              size: 32 * k,
              align: "center",
              alpha: a,
            });
        },
        over(beat, { day }) {
          words(beat);
          if (day === undefined) return;
          const m = monthOf(year, day),
            { ctx } = pen;
          ctx.strokeStyle = ground.ink;
          ctx.lineWidth = 4;
          ctx.strokeRect(cells[day].x - 4, box.y + m * row + row * 0.08, step * 0.8 + 8, row * 0.92 + 4);
        },
        pick(x, y) {
          const m = Math.floor((y - box.y) / row),
            d = Math.floor((x - gx) / step);
          if (m < 0 || m > 11 || d < 0 || d > 30) return;
          const day = starts[m] + d;
          return day < (starts[m + 1] ?? days.length) ? day : undefined;
        },
      };
    },
  };
}
