import { type Finding, monthOf, otherRequests, rate, weekDays } from "../findings";
import { count, fmt, months } from "../labels";
import { grounds, inks, stage } from "../pen";
import { sum } from "../stats";
import { percent, requestName, span, type Told } from "../tell";
import { figure, lay, type Plate, small } from "./shared";

type Of<K extends Finding["kind"]> = Finding & { kind: K };

// Two leaders share each month from opposite edges. The page is cut in two where the lead changed,
// and each half states its months and both shares.
export function handoff(f: Of<"handoff">, told: Told): Plate {
  return {
    key: "handoff",
    ground: grounds.paper,
    build(pen) {
      const { frame, k, ground } = pen,
        { box, words } = lay(pen, told, { column: 0.36 });
      const first = f.months.findIndex((m) => m.total),
        last = f.months.findLastIndex((m) => m.total),
        n = last - first + 1,
        cut = 26 * k,
        step = (box.w - cut) / n,
        base = box.y + box.h - 50 * k;
      const monthX = (m: number) => box.x + (m - first) * step + (m >= f.month ? cut : 0);
      const used = f.months.flatMap(({ from, to, total }, m) =>
        total ? [{ m, from: from / total, to: to / total }] : [],
      );
      const names = { from: f.from, to: f.to },
        color = { from: inks.black, to: inks.white };
      const pad = 20 * k,
        line = { size: 40 * k, weight: 800 };
      const sides = [
        { start: f.start, end: f.until, share: f.before, lead: "from" as const },
        { start: f.month, end: f.end, share: f.after, lead: "to" as const },
      ].map((s) => {
        // The longest run of recorded months carries the type.
        const runs: number[][] = [];
        for (const { m } of used)
          if (m >= s.start && m <= s.end) {
            const run = runs.at(-1);
            if (run?.at(-1) === m - 1) run.push(m);
            else runs.push([m]);
          }
        const run = runs.reduce((a, b) => (b.length > a.length ? b : a)),
          x = monthX(run[0]);
        const max = monthX(run[run.length - 1]) + step - x - 2 * pad;
        // The least ink of one side above or below type of this width.
        const ink = (who: "from" | "to", wide: number) =>
          Math.min(
            ...used.filter((u) => run.includes(u.m) && x + pad + wide > monthX(u.m)).map((u) => u[who]),
          );
        return { ...s, x: x + pad, max, ink };
      });
      // Where the ink is too narrow or too thin for a name, the name goes above the columns.
      const plain = box.y + 62 * k;
      const above = sides.map(({ lead, max, ink }) => {
        const wide = Math.min(max, pen.measure(names[lead], line));
        return (
          pen.fit(names[lead], { ...line, max }) < 28 * k || ink(lead, wide) * (base - plain) < 130 * k
        );
      });
      const roof = plain + (above.includes(true) ? 50 * k : 0),
        height = base - roof;
      return {
        focus: { x: monthX(f.month), y: base - height * 0.4, w: step, h: height * 0.4 },
        over(beat) {
          words(beat);
          const grow = (m: number) => stage(beat, 0.2 + (0.4 * (m - first)) / n, 0.2);
          // Neighbors overlap a little, so no seam shows between two months of one ink.
          const w = (m: number) => step + (m !== f.month - 1 && f.months[m + 1]?.total ? 4 : 0);
          for (const { m } of used) pen.rect(monthX(m), roof, w(m), height * grow(m), "#c3cbdc");
          for (const { m, from } of used)
            pen.rect(monthX(m), roof, w(m), from * height * grow(m), inks.coral);
          for (const { m, to } of used) {
            const h = to * height * grow(m);
            pen.rect(monthX(m), base - h, w(m), h, inks.cobalt);
          }
          for (let m = first; m <= last; m++)
            if (n < 8 || frame.wide || (m - f.month) % 2 === 0)
              pen.text(months[m], monthX(m) + step / 2, box.y + box.h, {
                ...small(pen),
                align: "center",
                color: m === f.month ? ground.ink : ground.soft,
                weight: m === f.month ? 800 : 550,
                alpha: grow(m),
              });
          const a = stage(beat, 0.62);
          for (const [i, { start, end, share, lead, x, max, ink: least }] of sides.entries()) {
            const top = lead === "from",
              left = monthX(start),
              w = top ? monthX(f.month) - cut - left : box.x + box.w - left;
            pen.text(span({ from: start, to: end }), left, box.y + 40 * k, {
              size: 44 * k,
              weight: 800,
              max: w,
              alpha: a,
            });
            const text = share ? percent(share[lead]) : "";
            if (above[i]) {
              const label = { ...line, size: 38 * k, max: w - 40 * k, alpha: a };
              // Next to very few months only the sentence above has room for a long name.
              const name = [`${names[lead]} ${text}`.trim(), names[lead]].find(
                (t) => pen.fit(t, label) > label.size * 0.67,
              );
              if (!name) continue;
              pen.rect(left, box.y + 60 * k, 28 * k, 28 * k, top ? inks.coral : inks.cobalt, a);
              pen.text(name, left + 40 * k, box.y + 88 * k, label);
              continue;
            }
            const deep = (wide: number) => least(lead, wide) * height - 2 * pad - 60 * k,
              fitted = pen.fit(text || " ", { ...figure(210 * k), max }),
              size = Math.min(fitted, deep(Math.min(max, pen.measure(text, figure(fitted)))) / 0.72),
              cap = text ? pen.cap(figure(size)) : 0;
            const y = top ? roof + pad + cap : base - pad - 60 * k;
            if (text) pen.text(text, x, y, { ...figure(size), color: color[lead], alpha: a });
            pen.text(names[lead], x, y + 54 * k, { ...line, max, color: color[lead], alpha: a });
            if (!share) continue;
            // The other side of the same months. Its label is as large as the ink above it allows.
            const other = top ? "to" : "from",
              ink = color[other],
              short = percent(share[other]),
              both = `${names[other]} ${short}`;
            const thin = (wide: number) => height * least(other, wide);
            const big = figure(84 * k),
              name = { ...line, size: 36 * k };
            const wide = Math.max(pen.measure(short, big), pen.measure(names[other], name));
            if (wide <= max && thin(wide) > 150 * k) {
              const at = top ? base - pad - 50 * k : roof + pad + 58 * k;
              pen.text(short, x, at, { ...big, max, color: ink, alpha: a });
              pen.text(names[other], x, at + 46 * k, { ...name, max, color: ink, alpha: a });
              continue;
            }
            const label = [both, short].find((t) => {
              const wide = pen.measure(t, line);
              return wide <= max && thin(wide) > 46 * k;
            });
            if (label)
              pen.text(label, x, top ? base - 11 * k : roof + 44 * k, {
                ...line,
                color: ink,
                alpha: a,
              });
          }
        },
      };
    },
  };
}

// Requests as rows. The dark part of each row went to one model.
export function task(f: Of<"task">, told: Told): Plate {
  return {
    key: "task",
    ground: grounds.pink,
    build(pen) {
      const { k, ground } = pen,
        { box, words } = lay(pen, told, { column: 0.36 });
      const top = box.y + 54 * k,
        space = 10 * k,
        lead = 1.5,
        unit = (box.h - 54 * k - space * (f.rows.length - 1)) / (f.rows.length - 1 + lead);
      let next = top;
      const rows = f.rows.map((r, i) => {
        const y = next,
          h = unit * (i ? 1 : lead);
        next += h + space;
        return {
          ...r,
          y,
          h,
          share: r.mine / r.total,
          name: r.task === otherRequests ? r.task : requestName(r.task),
        };
      });
      const usual = box.x + box.w * rate(f.outside);
      return {
        focus: { x: box.x, y: rows[0].y, w: box.w * rows[0].share, h: rows[0].h },
        over(beat) {
          words(beat);
          rows.forEach((r, i) => {
            const t = stage(beat, 0.25 + i * 0.07, 0.3);
            pen.rect(box.x, r.y, box.w, r.h, "#ffd9e8", t);
            pen.rect(box.x, r.y, box.w * r.share * t, r.h, i ? inks.black : inks.cobalt);
          });
          const a = stage(beat, 0.72);
          pen.rect(usual - 2 * k, top - 14 * k, 4 * k, box.y + box.h - top + 14 * k, inks.coral, a);
          rows.forEach((r, i) => {
            const size = Math.min(i ? 40 * k : 52 * k, r.h * 0.6),
              style = { size, weight: 750 },
              alpha = stage(beat, 0.55 + i * 0.03),
              middle = r.y + r.h / 2 + size * 0.35,
              wide = pen.measure(r.name, style);
            const count = `${percent(r.share)} of ${fmt(r.total)}`,
              tail = { ...style, size: Math.min(36 * k, r.h * 0.55), weight: 600 },
              room = box.w - pen.measure(count, tail) - 40 * k;
            // The label moves to the light side when the dark part is too short for it.
            const inside = box.w * r.share > wide + 50 * k,
              start = inside ? 22 * k : box.w * r.share + 22 * k;
            pen.text(r.name, box.x + start, middle, {
              ...style,
              color: inside ? inks.white : ground.ink,
              max: Math.max(60 * k, room - start),
              alpha,
            });
            const light = box.w * r.share < room;
            pen.text(count, box.x + box.w - 20 * k, middle, {
              ...tail,
              align: "right",
              color: light ? ground.ink : inks.white,
              alpha,
            });
          });
          const text = `Red line: ${percent(rate(f.outside))} of other requests`,
            style = { ...small(pen), color: ground.ink },
            wide = Math.min(pen.measure(text, style), box.w);
          pen.text(
            text,
            Math.max(box.x, Math.min(usual - wide / 2, box.x + box.w - wide)),
            box.y + 28 * k,
            { ...style, max: box.w, alpha: a },
          );
        },
      };
    },
  };
}

// Projects as streams through the year. A stream is as wide as its week was busy.
export function lanes(f: Of<"project">, told: Told, year: number): Plate {
  return {
    key: "project",
    ground: grounds.kelp,
    build(pen) {
      const { k, ground } = pen,
        { box, words } = lay(pen, told);
      const first = f.lanes.find((l) => l.name === f.name) ?? f.lanes[0],
        list = [first, ...f.lanes.filter((l) => l !== first)].slice(0, 5);
      const weeks = first.weeks.length,
        axis = 50 * k,
        label = 52 * k,
        unit = (box.h - axis) / list.length,
        room = unit - label - 16 * k,
        step = box.w / weeks,
        // One scale for every stream.
        scale = room / Math.max(...list.flatMap((l) => l.weeks));
      const middle = (i: number) => box.y + i * unit + label + room / 2;
      const from = box.x + f.start * step,
        w = (f.end - f.start + 1) * step;
      return {
        focus: { x: from, y: middle(0) - room / 2, w, h: room },
        over(beat) {
          words(beat);
          const shown = beat >= 1 ? 1 : stage(beat, 0.2, 0.55);
          list.forEach(({ name, weeks: row }, i) => {
            const a = stage(beat, 0.25 + i * 0.05),
              y = box.y + i * unit;
            pen.text(name, box.x, y + 38 * k, {
              size: 40 * k,
              weight: 750,
              max: box.w - 180 * k,
              color: i ? ground.soft : ground.ink,
              alpha: a,
            });
            pen.text(fmt(sum(row)), box.x + box.w, y + 38 * k, {
              ...small(pen),
              align: "right",
              alpha: a,
            });
            pen.rect(box.x, middle(i) - 1, box.w, 2, ground.line, a);
            for (const [week, n] of row.entries()) {
              if (!n || week / weeks > shown) continue;
              const h = Math.max(4, n * scale),
                focus = f.mode === "focus" && week >= f.start && week <= f.end,
                back = f.mode === "return" && week > f.end && week <= f.end + 8;
              pen.rect(
                box.x + week * step,
                middle(i) - h / 2,
                step * 0.9,
                h,
                i ? "#6fb8a6" : focus || back ? inks.sun : ground.ink,
              );
            }
          });
          const b = stage(beat, 0.7);
          if (f.mode === "return") {
            // The absence is a line with nothing on it.
            pen.rect(from, middle(0) - 3 * k, w, 6 * k, inks.sun, b);
            pen.text(`${count(f.end - f.start + 1, "week")} away`, from + w / 2, middle(0) - 24 * k, {
              size: 40 * k,
              weight: 750,
              color: inks.sun,
              align: "center",
              max: Math.max(w, 150 * k),
              alpha: b,
            });
          }
          for (const m of [0, 3, 6, 9]) {
            const week = first.weeks.findIndex((_, i) => monthOf(year, weekDays(year, i).end) === m);
            pen.text(months[m], box.x + week * step, box.y + box.h, {
              ...small(pen),
              alpha: stage(beat, 0.3),
            });
          }
        },
      };
    },
  };
}
