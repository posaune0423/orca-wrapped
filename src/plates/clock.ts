import type { Finding } from "../findings";
import { fmt } from "../labels";
import { grounds, inks, type Pen, stage } from "../pen";
import { sum } from "../stats";
import { hourName, percent, threeHours, type Told } from "../tell";
import { type Box, lay, type Plate, small } from "./shared";

type Of<K extends Finding["kind"]> = Finding & { kind: K };

function axis(pen: Pen, box: Box, y: number, alpha: number) {
  for (const h of [0, 6, 12, 18])
    pen.text(hourName(h), box.x + (h ? ((h + 0.5) * box.w) / 24 : 0), y, {
      ...small(pen),
      align: h ? "center" : "left",
      alpha,
    });
}

// The day as a skyline.
export function clock(f: Of<"clock">, told: Told): Plate {
  return {
    key: "clock",
    ground: grounds.night,
    build(pen) {
      const { k, ground } = pen,
        { box, words } = lay(pen, told);
      const base = box.y + box.h - 54 * k,
        roof = box.y + 62 * k,
        step = box.w / 24,
        high = Math.max(...f.hours);
      const tall = (n: number) => ((base - roof) * n) / high,
        late = (h: number) => h >= 18 || h < 5,
        lit = (h: number) => (f.mode === "late" ? late(h) : f.peaks.includes(h));
      const peak = f.peaks.reduce((a, b) => (f.hours[b] > f.hours[a] ? b : a));
      return {
        focus: {
          x: box.x + peak * step,
          y: base - tall(f.hours[peak]),
          w: step,
          h: tall(f.hours[peak]),
        },
        over(beat) {
          words(beat);
          f.hours.forEach((n, h) => {
            const t = stage(beat, 0.2 + h * 0.018, 0.25);
            pen.rect(
              box.x + h * step,
              base - tall(n) * t,
              step * 0.88,
              tall(n) * t,
              lit(h) ? inks.sun : inks.sky,
            );
          });
          pen.rect(box.x, base + 4 * k, box.w, 3, ground.line, stage(beat, 0.2));
          axis(pen, box, box.y + box.h, stage(beat, 0.3));
          let end = 0;
          for (const h of f.mode === "twice" ? [...f.peaks, f.low] : f.peaks) {
            const text = fmt(f.hours[h]),
              style = { size: 48 * k, weight: 800, align: "center" as const },
              half = pen.measure(text, style) / 2;
            // The low hour is labeled above its neighbors, which are taller.
            const high =
                f.mode === "twice" && h === f.low
                  ? Math.max(...f.hours.slice(h - 1, h + 2))
                  : f.hours[h],
              middle = Math.max(box.x + half, Math.min(box.x + (h + 0.44) * step, box.x + box.w - half));
            // Tied hours can be neighbors, with room for one number.
            if (f.mode === "late" && middle - half < end) continue;
            end = middle + half + 8 * k;
            pen.text(text, middle, base - tall(high) - 18 * k, { ...style, alpha: stage(beat, 0.68) });
          }
        },
      };
    },
  };
}

// Weekdays rise and weekends hang from one line. Both are shares of their own total.
export function weekend(f: Of<"weekend">, told: Told): Plate {
  return {
    key: "weekend",
    ground: grounds.night,
    build(pen) {
      const { k, ground } = pen,
        { box, words } = lay(pen, told);
      const share = (hours: number[]) => hours.map((n) => n / sum(hours)),
        up = share(f.hours),
        down = share(f.weekend),
        high = Math.max(...up, ...down);
      const step = box.w / 24,
        room = (box.h - 182 * k) / 2,
        line = box.y + 56 * k + room;
      const within = (h: number, from: number) => (h - from + 24) % 24 < 3;
      const side = (list: number[], from: number, rises: boolean, name: string, color: string) => {
        const three = sum([0, 1, 2].map((i) => list[(from + i) % 24])),
          style = { size: 40 * k, weight: 750 },
          y = rises ? box.y + 30 * k : box.y + box.h - 4 * k;
        return (beat: number) => {
          list.forEach((n, h) => {
            const size = ((room * n) / high) * stage(beat, 0.2 + h * 0.018, 0.25);
            pen.rect(
              box.x + h * step,
              rises ? line - size : line + 70 * k,
              step * 0.88,
              size,
              within(h, from) ? color : ground.line,
            );
          });
          pen.text(name, box.x, y, { ...style, color, alpha: stage(beat, 0.3) });
          pen.text(`${threeHours(from)}: ${percent(three)}`, box.x + box.w, y, {
            ...style,
            align: "right",
            max: box.w - pen.measure(name, style) - 30 * k,
            alpha: stage(beat, 0.7),
          });
        };
      };
      const sides = [
        side(up, f.usual, true, "Weekdays", inks.sky),
        side(down, f.moved, false, "Weekends", inks.sun),
      ];
      return {
        focus: { x: box.x + Math.min(21, f.moved) * step, y: line + 70 * k, w: step * 3, h: room * 0.8 },
        over(beat) {
          words(beat);
          for (const draw of sides) draw(beat);
          axis(pen, box, line + 47 * k, stage(beat, 0.3));
        },
      };
    },
  };
}
