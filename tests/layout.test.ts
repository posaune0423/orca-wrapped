import { expect, test } from "bun:test";
import { travel } from "../src/cells";
import { sample } from "../src/demo";
import { duration, plateFor, screen, timeline } from "../src/film";
import { analyze } from "../src/findings";
import { months } from "../src/labels";
import { edge, frameFor } from "../src/pen";
import { type Plate, plateOf } from "../src/plates";
import { privateNames, recap } from "../src/recap";
import { Collection, type Report } from "../src/stats";
import { scenesFor } from "../src/story";
import { reader, tell } from "../src/tell";
import { render } from "./pen";
import { even, sidebar, sparse, sprinter, weekender } from "./profiles";

// Artwork sizes in CSS pixels, from a small phone to a wide window.
const sizes = [
  [320, 326],
  [320, 414],
  [390, 513],
  [480, 446],
  [560, 596],
  [600, 646],
  [768, 626],
  [768, 870],
  [820, 1026],
  [1024, 446],
  [1024, 614],
  [1440, 746],
  [1920, 900],
];
function once(date: Date, n = 1) {
  const c = new Collection();
  for (let i = 0; i < n; i++) c.add({ date, session: "one" });
  return c.report("history");
}
const profiles: Record<string, Report> = {
  demo: sample(),
  weekender: weekender(),
  sprinter: sprinter(),
  sidebar: sidebar(),
  even: even(),
  sparse: sparse(),
  // Everything in the first hour of the day, where a centered label would leave the page.
  midnight: once(new Date(2026, 2, 3, 0), 654),
  first: once(new Date(2026, 0, 1)),
  last: once(new Date(2024, 11, 31)),
};
// Every finding of every profile, not only those that win a place in a story.
const pages: [string, Plate, number][] = Object.entries(profiles).flatMap(([name, report]) => {
  const history = report.source === "history",
    one = history ? "session start" : "prompt";
  return report.years.flatMap((y): [string, Plate, number][] => [
    ...scenesFor(y, history).map((s): [string, Plate, number] => [
      `${name} ${s.key}`,
      s.plate,
      y.days.length,
    ]),
    ...analyze(y, { history, names: privateNames, unknown: privateNames.model }).map(
      (f): [string, Plate, number] => [
        `${name} ${f.kind}`,
        plateOf(f, tell(f, y.year, one, reader), y.year),
        y.days.length,
      ],
    ),
  ]);
});

test("the profiles reach every kind of page", () => {
  const seen = new Set(pages.map(([, plate]) => plate.key));
  expect([...seen].sort()).toEqual(
    [
      "ask",
      "clock",
      "days",
      "depth",
      "gap",
      "half",
      "handoff",
      "length",
      "mix",
      "project",
      "rhythm",
      "task",
      "total",
      "week",
      "weekend",
    ].sort(),
  );
});
test("every mark stays inside the margins at any artwork size", () => {
  for (const [width, height] of sizes)
    for (const [name, plate, days] of pages) {
      const { boxes, cells, marks, focus, frame, pen } = render(plate, width, height),
        where = `${name} at ${width}x${height}`;
      if (cells.length) expect(cells.length, where).toBe(days);
      for (const b of [...boxes, ...cells, focus]) {
        if (![b.x, b.y, b.w, b.h].every(Number.isFinite)) throw Error(`${where}: no place`);
        if (b.w < 0 || b.h < 0) throw Error(`${where}: negative size ${JSON.stringify(b)}`);
        if (b.x < pen.left - 6 || b.x + b.w > pen.right + 6 || b.y < 0 || b.y + b.h > pen.bottom + 6)
          throw Error(`${where}: ${JSON.stringify(b)} leaves the margins`);
      }
      for (const m of marks)
        if (!Number.isFinite(m.x + m.y) || m.y > frame.h - 16 || m.y < pen.top - 60)
          throw Error(`${where}: ${m.text} at ${m.y}`);
    }
});
test("the margin is at least 20 px in a narrow panel and 48 px on a desktop", () => {
  for (const [width, least] of [
    [280, 20],
    [320, 20],
    [390, 24],
    [600, 36],
    [768, 48],
    [1440, 48],
    [1920, 64],
  ]) {
    expect(edge(width)).toBeGreaterThanOrEqual(least);
    for (const height of [300, 600, 900]) {
      const frame = frameFor(width, height);
      expect((frame.side * width) / frame.w).toBeCloseTo(edge(width));
    }
  }
});
test("the ink of the opening is the count of each day", () => {
  const y = sample().years[0],
    [{ plate }] = scenesFor(y, false);
  for (const [width, height] of [
    [390, 690],
    [1440, 746],
  ]) {
    const { cells } = render(plate, width, height),
      size = (i: number) => (width > height ? cells[i].w : cells[i].h);
    const day = y.days.indexOf(Math.max(...y.days)),
      other = y.days.findIndex((n) => n * 2 === y.days[day]);
    expect(y.days.every((n, i) => n > 0 === size(i) > 0)).toBe(true);
    // Twice the prompts, about twice the ink. A fixed gap parts the bands.
    expect(size(day) / size(other)).toBeGreaterThan(1.8);
    expect(size(day) / size(other)).toBeLessThan(2.3);
  }
});
test("the calendar keeps one legible line per month at any artwork size", () => {
  const y = sample().years[0],
    days = scenesFor(y, false).find((s) => s.key === "days");
  if (!days) throw Error("Missing calendar");
  for (const [width, height] of sizes) {
    const names = render(days.plate, width, height).marks.filter((m) => months.includes(m.text));
    // A very short panel names every second month.
    expect([6, 12], `${width}x${height}`).toContain(names.length);
    for (const [i, name] of names.entries())
      if (i)
        expect(name.y - names[i - 1].y, `${name.text} at ${width}x${height}`).toBeGreaterThan(
          name.size * 0.75,
        );
  }
});
test("weekday values and captions keep clear of the letters under them", () => {
  const find = (key: string) => pages.find(([, plate]) => plate.key === key)?.[1];
  const rhythm = find("rhythm"),
    ask = find("ask");
  if (!rhythm || !ask) throw Error("Missing page");
  for (const [width, height] of sizes) {
    const { marks, pen } = render(rhythm, width, height),
      letters = marks.filter((m) => /^[MTWFS]$/.test(m.text));
    expect(letters.length).toBe(7);
    // Neighbors stay at least a fifth of a column apart.
    const step = letters[1].x - letters[0].x;
    for (const [i, m] of letters.entries())
      if (i) expect(m.left - letters[i - 1].right).toBeGreaterThan(step * 0.2);
    const words = render(ask, width, height).marks,
      at = words.findIndex((m) => m.text === "Please");
    expect(words[at + 1].y - words[at].y).toBeGreaterThan(60 * pen.k);
  }
});
test("days finish their move between two pages before the words need them", () => {
  expect(travel).toBeLessThan(0.6);
});
test("a film draws every frame without a missing place, and its loop has no cut", () => {
  const drawn: string[] = [];
  const target = { canvas: null as unknown };
  const ctx = new Proxy(target, {
    get: (_, key) => {
      if (key === "measureText")
        return (text: string) => ({
          width: text.length * 20,
          actualBoundingBoxAscent: 30,
          actualBoundingBoxDescent: 0,
        });
      return (...args: unknown[]) => {
        if (args.some((n) => typeof n === "number" && !Number.isFinite(n)))
          throw Error(`${String(key)} got ${args}`);
        drawn.push(`${String(key)} ${args}`);
      };
    },
    set: () => true,
  });
  const canvas = { width: 1080, height: 1350, getContext: () => ctx } as unknown as HTMLCanvasElement;
  const logo = { naturalWidth: 0 } as HTMLImageElement;
  for (const [name, report] of Object.entries(profiles)) {
    const film = recap(report.years[0], report, false, { calendar: true, insights: true, git: true });
    for (const { name } of timeline(film)) expect(plateFor(name, film)).toBeDefined();
    const draw = screen(canvas, film, logo);
    const frame = (seconds: number) => {
      drawn.length = 0;
      draw(seconds);
      return drawn.join("\n");
    };
    const first = frame(0);
    for (let t = 0; t < duration; t += 0.25)
      expect(frame(t).length, `${name} at ${t}`).toBeGreaterThan(100);
    expect(frame(duration), name).toBe(first);
  }
});
