import { type Finding, type Part, rate } from "../findings";
import { count, fmt, phraseLabel } from "../labels";
import { type Ground, grounds, inks, stage } from "../pen";
import { kinds, lengths, type Row, sum } from "../stats";
import { percent, requestName, span, type Told } from "../tell";
import { figure, lay, type Plate, small } from "./shared";

type Of<K extends Finding["kind"]> = Finding & { kind: K };

// The words themselves, once for each half of the year. Letter height follows their share.
export function ask(f: Of<"ask">, told: Told): Plate {
  return {
    key: "ask",
    ground: grounds.sun,
    build(pen) {
      const { k, ground } = pen,
        { box, words } = lay(pen, told);
      const text = phraseLabel(f.phrase),
        high = Math.max(rate(f.early), rate(f.late)),
        label = 78 * k,
        between = 56 * k;
      const fitted = { ...figure(1000), max: box.w },
        size = pen.fit(text, fitted),
        cap = pen.cap({ ...fitted, size }),
        // Letters such as y reach below the line, and stretch with the rest.
        below = pen.drop(text, { ...fitted, size }) / cap;
      const room = box.h - 2 * label - between,
        both = ((rate(f.early) + rate(f.late)) / high) * (1 + below),
        full = Math.min(room / both, cap * 2.4);
      let next = box.y + Math.max(0, (box.h - full * both - 2 * label - between) / 2);
      const parts = [f.early, f.late].map((part: Part, i) => {
        const h = (full * rate(part)) / high,
          y = next + h;
        next = y + h * below + label + between;
        return { part, h, y, color: i ? inks.cobalt : ground.ink };
      });
      const main = parts[parts[0].h > parts[1].h ? 0 : 1];
      return {
        focus: { x: box.x, y: main.y - main.h, w: box.w, h: main.h },
        over(beat) {
          words(beat);
          parts.forEach(({ part, h, color, y }, i) => {
            const t = stage(beat, 0.25 + i * 0.25, 0.3),
              // Short letters also get narrower, so they stay letters.
              scale = Math.min(1, h / (cap * 0.42));
            if (h * t > 1)
              pen.text(text, box.x, y, {
                ...figure(size * scale),
                tall: (h * t) / (cap * scale),
                color,
              });
            pen.text(`${percent(rate(part))} of prompts, ${span(part)}`, box.x, y + h * below + 66 * k, {
              size: 40 * k,
              weight: 700,
              alpha: t,
            });
          });
        },
      };
    },
  };
}

// Two bars per group, the first half of the year above the second.
export function length(f: Of<"length">, told: Told): Plate {
  return {
    key: "length",
    ground: grounds.sun,
    build(pen) {
      const { k, ground } = pen,
        { box, words } = lay(pen, told);
      const names = lengths.map((n, i) => (i ? `${lengths[i - 1] + 1}–${n}` : `Up to ${n}`));
      names.push(`Over ${fmt(lengths[lengths.length - 1])}`);
      const shares = (g: number[]) => g.map((n) => n / sum(g)),
        early = shares(f.groups.early),
        late = shares(f.groups.late),
        high = Math.max(...early, ...late);
      const legend = 66 * k,
        label = 200 * k,
        reach = box.w - label - 110 * k,
        row = (box.h - legend) / names.length,
        bar = Math.min(row * 0.4, 110 * k);
      const y = (i: number) => box.y + legend + i * row + (row - 2 * bar) / 2;
      return {
        focus: { x: box.x + label, y: y(3), w: reach * 0.5, h: 2 * bar },
        over(beat) {
          words(beat);
          let x = box.x;
          for (const [part, color] of [
            [f.early, ground.ink],
            [f.late, inks.coral],
          ] as const) {
            const style = { size: 40 * k, weight: 700 },
              a = stage(beat, 0.25);
            pen.rect(x, box.y + 4 * k, 34 * k, 34 * k, color, a);
            pen.text(span(part), x + 50 * k, box.y + 36 * k, { ...style, alpha: a });
            x += 110 * k + pen.measure(span(part), style);
          }
          pen.text("Characters", box.x + box.w, box.y + 36 * k, {
            ...small(pen),
            align: "right",
            max: box.x + box.w - x,
            alpha: stage(beat, 0.25),
          });
          names.forEach((name, i) => {
            const a = stage(beat, 0.3 + i * 0.05),
              t = stage(beat, 0.3 + i * 0.05, 0.35);
            pen.text(name, box.x, y(i) + bar + 13 * k, {
              size: 38 * k,
              weight: 700,
              max: label - 20 * k,
              alpha: a,
            });
            [early[i], late[i]].forEach((share, side) => {
              const w = Math.max(3, (reach * share) / high) * t;
              pen.rect(box.x + label, y(i) + side * bar, w, bar - 3 * k, side ? inks.coral : ground.ink);
              if (bar > 26 * k)
                pen.text(
                  percent(share),
                  box.x + label + w + 14 * k,
                  y(i) + (side + 0.5) * bar + 11 * k,
                  {
                    ...small(pen),
                    size: Math.min(34 * k, bar * 0.9),
                    color: ground.ink,
                    alpha: a,
                  },
                );
            });
          });
        },
      };
    },
  };
}

// One block per prompt in an average chat, or per 2, 5, 10 and so on when chats are very long.
const mostBlocks = 400;
function unitOf(high: number) {
  for (let ten = 1; ; ten *= 10)
    for (const unit of [ten, 2 * ten, 5 * ten]) if (high / unit <= mostBlocks) return unit;
}
export function depth(f: Of<"depth">, told: Told): Plate {
  return {
    key: "depth",
    ground: grounds.sun,
    build(pen) {
      const { k, ground } = pen,
        { box, words } = lay(pen, told);
      const unit = unitOf(Math.max(rate(f.early), rate(f.late))),
        high = Math.max(rate(f.early), rate(f.late)) / unit,
        label = 70 * k,
        half = (box.h - 40 * k) / 2 - label;
      // The largest square that lets both halves fit.
      let step = Math.max(8, half);
      while (step > 6 && Math.ceil(Math.ceil(high) / Math.floor(box.w / step)) * step > half)
        step *= 0.96;
      const cols = Math.max(1, Math.floor(box.w / step));
      return {
        focus: { x: box.x, y: box.y + 2 * label + half + 40 * k, w: step, h: step },
        over(beat) {
          words(beat);
          [f.early, f.late].forEach((part, side) => {
            const y = box.y + side * (half + label + 40 * k),
              turns = rate(part),
              n = turns / unit;
            pen.text(
              `${span(part)}: ${turns >= 10 ? fmt(Math.round(turns)) : turns.toFixed(1)} turns per chat${unit > 1 ? `, ${fmt(unit)} per square` : ""}`,
              box.x,
              y + 42 * k,
              { size: 42 * k, weight: 750, max: box.w, alpha: stage(beat, 0.25 + side * 0.2) },
            );
            for (let i = 0; i < n; i++)
              pen.rect(
                box.x + (i % cols) * step,
                y + label + Math.floor(i / cols) * step,
                step * 0.88 * Math.min(1, n - i) * stage(beat, 0.3 + side * 0.2 + (0.3 * i) / n, 0.15),
                step * 0.88,
                side ? inks.coral : ground.ink,
              );
          });
        },
      };
    },
  };
}

// The whole mix, before and after. A band that widens took a larger share.
export function mix(f: Of<"mix">, told: Told): Plate {
  return {
    key: "mix",
    ground: grounds.lilac,
    build(pen) {
      const { k, ground } = pen,
        { box, words } = lay(pen, told);
      const early = f.groups.early.map((n) => n / sum(f.groups.early)),
        late = f.groups.late.map((n) => n / sum(f.groups.late)),
        other = kinds.length - 1;
      const order = [...kinds.keys()].sort(
        (a, b) => Number(a === other) - Number(b === other) || early[b] + late[b] - early[a] - late[a],
      );
      const top = box.y + 52 * k,
        room = box.h - 52 * k,
        post = Math.min(330 * k, box.w * 0.36),
        x1 = box.x + box.w - post;
      let left = top,
        right = top;
      const bands = order.map((i, at) => {
        const main = kinds[i] === f.task,
          counter = kinds[i] === f.other;
        const band = {
          name: requestName(kinds[i]),
          share: [early[i], late[i]],
          y0: left,
          h0: early[i] * room,
          y1: right,
          h1: late[i] * room,
          main,
          color: main ? inks.coral : counter ? ground.ink : at % 2 ? "#efe8ff" : "#ffffff",
          text: counter ? inks.white : inks.black,
        };
        left += band.h0;
        right += band.h1;
        return band;
      });
      const main = bands.find((band) => band.main) ?? bands[0];
      return {
        focus: { x: x1, y: main.y1, w: post, h: main.h1 },
        over(beat) {
          words(beat);
          const t = stage(beat, 0.35, 0.35),
            soon = stage(beat, 0.2),
            late = stage(beat, 0.6),
            head = { size: 40 * k, weight: 750 };
          pen.text(span(f.early), box.x, box.y + 32 * k, { ...head, alpha: soon });
          pen.text(span(f.late), box.x + box.w, box.y + 32 * k, {
            ...head,
            align: "right",
            alpha: late,
          });
          for (const { name, share, y0, h0, y1, h1, color, text } of bands) {
            const start = box.x + post - 1,
              end = start + (x1 + 1 - start) * t,
              line = 2.5 * k,
              at = (v0: number, v1: number) => v0 + (v1 - v0) * t;
            pen.rect(box.x, y0, post, Math.max(0, h0 - line), color, soon);
            if (t)
              pen.shape(
                [
                  [start, y0],
                  [end, at(y0, y1)],
                  [end, at(y0 + h0, y1 + h1) - line],
                  [start, y0 + h0 - line],
                ],
                color,
              );
            pen.rect(x1, y1, post, Math.max(0, h1 - line), color, late);
            const style = { size: 36 * k, weight: 750, color: text };
            if (h0 > 42 * k)
              pen.text(`${name} ${percent(share[0])}`, box.x + 16 * k, y0 + h0 / 2 + 12 * k, {
                ...style,
                max: post + 60 * k,
                alpha: soon,
              });
            if (h1 > 42 * k)
              pen.text(percent(share[1]), box.x + box.w - 16 * k, y1 + h1 / 2 + 12 * k, {
                ...style,
                align: "right",
                alpha: late,
              });
          }
        },
      };
    },
  };
}

// A plain ranking for years that hold counts but no change worth a page.
export function rank(key: string, ground: Ground, rows: Row[], one: string, told: Told): Plate {
  return {
    key,
    ground,
    build(pen) {
      const { k } = pen,
        { box, words } = lay(pen, told);
      const high = Math.max(...rows.map((r) => r[1]), 1),
        row = Math.min(box.h / rows.length, 300 * k),
        name = Math.min(52 * k, row * 0.36),
        bar = Math.max(4, row - name * 1.5 - 26 * k);
      return {
        focus: { x: box.x, y: box.y + name * 1.4, w: box.w, h: bar },
        over(beat) {
          words(beat);
          rows.forEach(([text, n], i) => {
            const y = box.y + i * row,
              alpha = stage(beat, 0.25 + i * 0.07),
              style = { size: name, weight: 750, alpha };
            pen.text(text, box.x, y + name, { ...style, max: box.w * 0.62 });
            pen.text(i ? fmt(n) : count(n, one), box.x + box.w, y + name, {
              ...style,
              align: "right",
              max: box.w * 0.36,
            });
            const w = (box.w * n * stage(beat, 0.3 + i * 0.07, 0.35)) / high;
            pen.rect(box.x, y + name * 1.4, w, bar, i ? pen.ground.ink : inks.coral);
          });
        },
      };
    },
  };
}

// Commits and pull requests as plain figures. Nothing links them to prompts.
export function output(data: { commits?: number; prs?: number }): Plate {
  return {
    key: "git",
    ground: grounds.kelp,
    build(pen) {
      const { frame, k, left, width, top, bottom, ground } = pen;
      const groups = [
        { n: data.commits, name: "commit" },
        { n: data.prs, name: "pull request" },
      ].flatMap(({ n, name }) => (n === undefined ? [] : [{ n, name: count(n, name, false) }]));
      const across = frame.wide,
        w = across ? width / groups.length - 30 * k : width,
        h = across ? bottom - top : (bottom - top) / groups.length;
      return {
        focus: { x: left, y: top, w, h },
        over(beat) {
          groups.forEach(({ n, name }, i) => {
            const x = left + (across ? i * (w + 60 * k) : 0),
              y = top + 20 * k + (across ? 0 : i * h),
              size = Math.min(pen.fit(fmt(n), { ...figure(900 * k), max: w }), (h - 130 * k) / 0.84),
              cap = pen.cap(figure(size)),
              // A comma reaches below the figure.
              under = y + cap + pen.drop(fmt(n), figure(size)) + 66 * k,
              alpha = stage(beat, 0.25 + i * 0.15, 0.3);
            pen.text(fmt(n), x, y + cap, { ...figure(size), color: i ? inks.sun : ground.ink, alpha });
            pen.text(name, x, under, { size: 52 * k, weight: 700, alpha });
          });
        },
      };
    },
  };
}
