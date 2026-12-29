import { count, fmt } from "../labels";
import { allocate, disc, type Lights, settle, unitFor } from "../lights";
import { coral, ease, grounds, mix, stage } from "../pen";
import type { Row } from "../stats";
import { type Head, type Plate, scaleFor, small } from "./shared";

// A clock face. Bars grow outward in proportion to the count in each local hour.
export function dial(hours: number[], one: string, hour: string, head: Head): Plate {
  return {
    key: "hours",
    ground: grounds.abyss,
    build(pen, n, unit) {
      const { frame, k, left, width, top, bottom, ground } = pen;
      const words = pen.column(head(pen), frame.wide ? width * 0.38 : width);
      const space = frame.wide
        ? Math.min(bottom - top + 70, width * 0.56 + 68 * k)
        : Math.min(width, bottom - top - words.height - 60);
      const R = space / 2 - 46 * k,
        inner = R * 0.42;
      const cx = frame.wide ? left + width * 0.72 : frame.w / 2,
        cy = frame.wide ? (top + bottom) / 2 - 22 : (top + words.height + 40 + bottom) / 2;
      const high = Math.max(...hours),
        reach = R - inner - 34 * k,
        bar = ((2 * Math.PI * inner) / 24) * 0.74;
      const spacing = Math.sqrt((bar * reach) / high),
        wide = Math.max(1, Math.round(bar / spacing));
      const lights: Lights = [];
      const angle = (h: number) => ((h + 0.5) * Math.PI) / 12 - Math.PI / 2;
      allocate(hours, unit, n).forEach((c, h) => {
        const a = angle(h),
          rows = Math.ceil(c / wide),
          length = (reach * hours[h]) / high;
        for (let j = 0; j < c; j++) {
          const out = inner + ((Math.floor(j / wide) + 0.5) * length) / rows,
            across = ((j % wide) + 0.5) * (bar / wide) - bar / 2;
          lights.push({
            x: cx + Math.cos(a) * out - Math.sin(a) * across,
            y: cy + Math.sin(a) * out + Math.cos(a) * across,
            r: Math.max(1.5, Math.min(bar / wide, spacing) * 0.42),
            color: hours[h] === high ? coral : ground.glow,
            alpha: 1,
          });
        }
      });
      const rings = scaleFor(high).slice(-2),
        tied = hours.filter((v) => v === high).length > 1;
      return {
        lights: settle(lights, n),
        words(beat) {
          words.draw(left, frame.wide ? (top + bottom - words.height) / 2 : top, beat);
          for (const v of rings)
            pen.text(fmt(v), cx + 8, cy - inner - (reach * v) / high - 6, {
              ...small(pen),
              size: 32 * k,
              halo: true,
              alpha: stage(beat, 0.25),
            });
        },
        draw(beat) {
          const a = stage(beat, 0.25),
            grow = ease((beat - 0.35) / 0.5);
          for (const v of rings) pen.dot(cx, cy, inner + (reach * v) / high, ground.line, a, 2);
          pen.dot(cx, cy, inner - 5, ground.line, a, 2);
          const { ctx } = pen;
          hours.forEach((v, h) => {
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(angle(h));
            pen.rect(
              inner,
              -bar / 2,
              Math.max(3, (reach * v) / high) * grow,
              bar,
              hours[h] === high ? coral : ground.glow,
              v ? 0.6 : 0.2,
            );
            ctx.restore();
          });
          for (const [h, name] of [
            [0, "12 am"],
            [3, "3"],
            [6, "6 am"],
            [9, "9"],
            [12, "12 pm"],
            [15, "3"],
            [18, "6 pm"],
            [21, "9"],
          ] as const) {
            const t = (h * Math.PI) / 12 - Math.PI / 2,
              r = R + 12 * k;
            pen.text(name, cx + Math.cos(t) * r, cy + Math.sin(t) * r + 11 * k, {
              ...small(pen),
              size: 34 * k,
              align: h === 6 ? "right" : h === 18 ? "left" : "center",
              alpha: a,
            });
          }
          pen.text(hour, cx, cy + 12 * k, {
            size: Math.min(104 * k, inner * 0.5),
            weight: 850,
            expanded: true,
            align: "center",
            max: inner * 1.7,
            alpha: stage(beat, 0.15),
          });
          pen.text(tied ? `${fmt(high)} each` : count(high, one), cx, cy + 66 * k, {
            ...small(pen),
            align: "center",
            max: inner * 1.5,
            alpha: stage(beat, 0.3),
          });
        },
      };
    },
  };
}

// Sixty marks across. For an ordinary chat, a mark is a minute and a row is an hour.
export function span(minutes: number, head: Head): Plate {
  return {
    key: "span",
    ground: grounds.pelagic,
    build(pen, n) {
      const { frame, k, left, right, width, top, bottom, ground } = pen;
      const words = pen.column(head(pen), frame.wide ? width * 0.4 : width);
      const unit = [1, 5, 60, 1440].find((u) => minutes / u <= 720) ?? Math.ceil(minutes / 720);
      const marks = Math.ceil(minutes / unit),
        rows = Math.ceil(marks / 60);
      const gx = frame.wide ? left + width * 0.45 : left,
        w = right - gx;
      const gy = top + (frame.wide ? 30 : words.height + 110 * k);
      const row = Math.min(230 * k + (frame.wide ? 40 : 0), (bottom - 60 * k - gy) / rows),
        cell = w / 60;
      const name = (u: number) =>
        u === 1
          ? "1 minute"
          : u < 60
            ? `${u} minutes`
            : u === 60
              ? "1 hour"
              : u === 1440
                ? "1 day"
                : `${fmt(u)} minutes`;
      const per = unit === 1 ? "1 hour" : unit === 5 ? "5 hours" : unit === 60 ? "60 hours" : "60 marks";
      return {
        lights: Array.from({ length: n }, (_, i) => ({
          x: gx + ((i % marks) % 60) * cell + cell / 2,
          y: gy + Math.floor((i % marks) / 60) * row + row * 0.4,
          r: 3,
          color: ground.ink,
          alpha: 0,
        })),
        words: (beat) => words.draw(left, frame.wide ? (top + bottom - words.height) / 2 : top, beat),
        draw(beat) {
          const shown = Math.ceil(marks * ease((beat - 0.3) / 0.65));
          for (let r = 0; r < rows; r++)
            pen.rect(gx, gy + r * row + row * 0.78, w, 2, ground.line, stage(beat, 0.2));
          for (let i = 0; i < shown; i++) {
            const major = (i + 1) % 15 === 0;
            pen.rect(
              gx + (i % 60) * cell + cell * 0.2,
              gy + Math.floor(i / 60) * row + (major ? 0 : row * 0.12),
              cell * 0.6,
              row * (major ? 0.78 : 0.66),
              major ? ground.ink : ground.glow,
            );
          }
          pen.text(`One mark is ${name(unit)}. One row is ${per}.`, gx, gy + rows * row + 30 * k, {
            ...small(pen),
            alpha: stage(beat, 0.5),
          });
        },
      };
    },
  };
}

// The phrase is the picture, above the prompts that used it.
export function phrase(data: Row[], head: Head): Plate {
  return {
    key: "phrase",
    ground: grounds.coral,
    build(pen, n, unit) {
      const { frame, k, left, right, width, top, bottom, ground } = pen;
      const column = frame.wide ? width * 0.52 : width;
      const style = { size: 250 * k, weight: 850, expanded: true };
      const word = data[0][0].split(" ").reduce((a, b) => (b.length > a.length ? b : a));
      const size = style.size * Math.min(1, column / pen.measure(word, style));
      const lead = pen.column(
        [{ ...style, text: data[0][0], size, wrap: true, leading: 0.95, at: 0.25 }],
        column,
      );
      const words = pen.column(head(pen), column);
      const others = data.slice(1, 5),
        row = 78 * k;
      const wordsY = top + 20 * k + lead.height + 64 * k,
        list = others.length * row;
      const gx = frame.wide ? left + width * 0.58 : left,
        gy = frame.wide ? top : wordsY + words.height + 60 * k,
        w = right - gx,
        h = Math.max(60, bottom - (list ? list + 44 * k : 0) - gy);
      const found = Math.max(1, Math.round(data[0][1] / unit));
      const step = Math.min(64 * k, Math.sqrt((w * h) / found)),
        cols = Math.max(1, Math.floor(w / step)),
        used = Math.ceil(found / cols),
        dy = Math.min(step, h / used);
      return {
        lights: settle(
          Array.from({ length: Math.min(n, found) }, (_, i) => ({
            x: gx + ((i % cols) + 0.5) * (w / cols),
            y: gy + (Math.floor(i / cols) + 0.5) * dy,
            r: Math.min(dy, w / cols) * 0.36,
            color: ground.ink,
            alpha: 1,
          })),
          n,
        ),
        words(beat) {
          lead.draw(left, top + 20 * k, beat);
          words.draw(left, wordsY, beat);
        },
        draw(beat) {
          others.forEach(([name, v], i) => {
            const y = bottom - (others.length - 1 - i) * row,
              a = stage(beat, 0.4 + i * 0.07);
            pen.rect(gx, y - 56 * k, w, 2.5, ground.line, a);
            pen.text(name, gx, y - 8 * k, { size: 44 * k, weight: 650, max: w * 0.72, alpha: a });
            pen.text(fmt(v), right, y - 8 * k, { size: 44 * k, weight: 650, align: "right", alpha: a });
          });
        },
      };
    },
  };
}

// Discs keep one light density, so their areas compare directly.
export function discs(data: Row[], head: Head, note?: string): Plate {
  return {
    key: "projects",
    ground: grounds.foam,
    build(pen, n, unit) {
      const { frame, k, left, width, top, bottom, ground } = pen;
      const words = pen.column(head(pen), frame.wide ? width * 0.34 : width);
      const gx = frame.wide ? left + width * 0.4 : left,
        gy = frame.wide ? top - 40 : top + words.height + 60 * k,
        w = pen.right - gx,
        h = bottom - (note ? 60 * k : 0) - gy;
      const label = 112 * k,
        pad = 34 * k;
      const lines = frame.wide || data.length === 1 ? [data] : [data.slice(0, 1), data.slice(1)];
      const size = (row: Row[], R: number) =>
        row.map(([, v]) => Math.max(8, R * Math.sqrt(v / data[0][1])));
      let R = Math.min(w, h) / 2;
      const fits = () => {
        const all = lines.map((row) => size(row, R));
        return (
          all.every((r) => r.reduce((sum, v) => sum + Math.max(2 * v, 170 * k) + pad, -pad) <= w) &&
          all.reduce((sum, r) => sum + 2 * Math.max(...r) + label, 0) <= h
        );
      };
      while (R > 20 && !fits()) R *= 0.97;
      const spots: { x: number; y: number; r: number; floor: number }[] = [];
      const used = lines.map((row) => size(row, R));
      const tall = used.reduce((sum, r) => sum + 2 * Math.max(...r) + label, 0);
      let y = gy + (h - tall) / 2;
      for (const radii of used) {
        const across = radii.map((r) => Math.max(2 * r, 170 * k));
        const free =
          (w - across.reduce((a, b) => a + b, 0)) / (radii.length + (radii.length > 1 ? -1 : 1));
        let x = radii.length > 1 ? gx : gx + free / 2;
        const floor = y + 2 * Math.max(...radii);
        radii.forEach((r, i) => {
          spots.push({ x: x + across[i] / 2, y: floor - r, r, floor });
          x += across[i] + free;
        });
        y = floor + label;
      }
      const lights: Lights = [];
      allocate(
        data.map((d) => d[1]),
        unit,
        n,
      ).forEach((c, i) => {
        if (c)
          lights.push(
            ...disc(c, spots[i].x, spots[i].y, spots[i].r, (rim) =>
              i ? mix(ground.glow, ground.deep, rim) : mix("#0a1550", "#1a33c4", rim),
            ),
          );
      });
      return {
        lights: settle(lights, n),
        words: (beat) => words.draw(left, frame.wide ? (top + bottom - words.height) / 2 : top, beat),
        draw(beat) {
          data.forEach(([name, v], i) => {
            const s = spots[i],
              a = stage(beat, 0.5 + i * 0.06),
              max = Math.max(2 * s.r, 170 * k) + pad * 0.6;
            pen.text(name, s.x, s.floor + 50 * k, {
              size: 42 * k,
              weight: 700,
              align: "center",
              max,
              alpha: a,
            });
            pen.text(fmt(v), s.x, s.floor + 92 * k, {
              ...small(pen),
              size: 36 * k,
              align: "center",
              alpha: a,
            });
          });
          if (note) pen.text(note, gx, bottom, { ...small(pen), max: w, alpha: stage(beat, 0.6) });
        },
      };
    },
  };
}

// Commits are squares and pull requests are rings. One mark each, at one scale.
export function marks(data: { commits?: number; prs?: number }, head: Head): Plate {
  return {
    key: "git",
    ground: grounds.pelagic,
    build(pen, n) {
      const { frame, k, left, right, width, top, bottom, ground } = pen;
      const words = pen.column(head(pen), frame.wide ? width * 0.32 : width),
        titled = words.height > 0;
      const groups = [
        {
          v: data.commits,
          name: data.commits === 1 ? "commit authored" : "commits authored",
          ring: false,
        },
        {
          v: data.prs,
          name: data.prs === 1 ? "pull request opened" : "pull requests opened",
          ring: true,
        },
      ].filter((g): g is { v: number; name: string; ring: boolean } => g.v !== undefined);
      const gx = frame.wide && titled ? left + width * 0.38 : left,
        gy = frame.wide || !titled ? top : top + words.height + 80 * k,
        w = right - gx,
        h = bottom - gy;
      const sum = groups.reduce((a, g) => a + g.v, 0),
        unit = unitFor(sum);
      const title = 178 * k,
        between = 74 * k,
        room = h - groups.length * title - (groups.length - 1) * between - (unit > 1 ? 50 * k : 0);
      let step = 46 * k + 10;
      const cols = () => Math.floor(w / step);
      const tall = (v: number) => Math.ceil(Math.ceil(v / unit) / cols()) * step;
      while (step > 4 && groups.reduce((a, g) => a + tall(g.v), 0) > room) step *= 0.97;
      const c = cols();
      return {
        lights: Array.from({ length: n }, (_, i) => {
          const at = groups[0]?.v ? i % Math.max(1, Math.ceil(groups[0].v / unit)) : 0;
          return {
            x: gx + ((at % c) + 0.5) * step,
            y: gy + title + (Math.floor(at / c) + 0.5) * step,
            r: 2,
            color: ground.ink,
            alpha: 0,
          };
        }),
        words: (beat) => words.draw(left, frame.wide ? (top + bottom - words.height) / 2 : top, beat),
        draw(beat) {
          let y = gy;
          groups.forEach((g, gi) => {
            const a = stage(beat, 0.15 + gi * 0.15);
            const style = { size: 176 * k, weight: 850, expanded: true, max: w * 0.62 };
            pen.text(fmt(g.v), gx - 4, y + 130 * k, { ...style, alpha: a });
            pen.text(
              g.name,
              gx + Math.min(pen.measure(fmt(g.v), style), style.max) + 26 * k,
              y + 130 * k,
              {
                size: 44 * k,
                weight: 600,
                color: ground.soft,
                max: right - gx - Math.min(pen.measure(fmt(g.v), style), style.max) - 26 * k,
                alpha: a,
              },
            );
            const total = Math.ceil(g.v / unit),
              shown = Math.ceil(total * ease((beat - 0.3 - gi * 0.1) / 0.55));
            for (let i = 0; i < shown; i++) {
              const x = gx + (i % c) * step,
                my = y + title + Math.floor(i / c) * step;
              if (g.ring)
                pen.dot(x + step * 0.42, my + step * 0.42, step * 0.3, ground.ink, 1, step * 0.17);
              else pen.rect(x, my, step * 0.76, step * 0.76, ground.glow);
            }
            y += title + tall(g.v) + between;
          });
          if (unit > 1)
            pen.text(`One mark is about ${fmt(unit)}`, gx, bottom, {
              ...small(pen),
              alpha: stage(beat, 0.5),
            });
        },
      };
    },
  };
}
