import { expect, test } from "bun:test";
import { sample } from "../src/demo";
import { shine } from "../src/lights";
import { months } from "../src/labels";
import { rolling, windowDays } from "../src/plates";
import { scenesFor } from "../src/story";
import { Collection } from "../src/stats";
import { edge, frameFor, Pen } from "../src/pen";
import { render } from "./pen";

// Artwork sizes in CSS pixels, from a small phone to a wide window.
const sizes = [
  [320, 414],
  [390, 513],
  [480, 446],
  [560, 596],
  [600, 596],
  [600, 646],
  [640, 596],
  [700, 646],
  [768, 626],
  [768, 870],
  [820, 1026],
  [1024, 446],
  [1024, 614],
  [1440, 746],
];
test("every light has a place and no light disappears at any artwork size", () => {
  const y = sample().years[0],
    scenes = scenesFor(y, false);
  for (const [width, height] of sizes)
    for (const { key, plate } of scenes) {
      const { lights, frame } = render(plate, y.total, width, height),
        name = `${key} at ${width}x${height}`;
      const lost = lights.filter((l) => !(l.r > 0) || !Number.isFinite(l.x + l.y));
      expect(`${name}: ${lost.length}`).toBe(`${name}: 0`);
      const outside = lights.filter(
        (l) => l.alpha && (l.x - l.r < 0 || l.x + l.r > frame.w || l.y - l.r < 0 || l.y + l.r > frame.h),
      );
      expect(`${name}: ${outside.length}`).toBe(`${name}: 0`);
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
test("lights stay out of the margin while they move", () => {
  const y = sample().years[0],
    scenes = scenesFor(y, false);
  for (const [width, height] of sizes)
    for (const [i, { key, plate }] of scenes.entries()) {
      if (!i) continue;
      const from = render(scenes[i - 1].plate, y.total, width, height).lights,
        { lights, frame } = render(plate, y.total, width, height);
      let least = frame.w;
      const arc = (x: number, _: number, r: number) => {
        least = Math.min(least, x - r, frame.w - x - r);
      };
      const ctx = { arc, beginPath() {}, fill() {} } as unknown as CanvasRenderingContext2D;
      for (const beat of [0.15, 0.3, 0.45, 0.6, 0.75, 0.9])
        shine(new Pen(ctx, frame), from, lights, beat);
      // A light on a line or a tile may reach past its center by its own radius.
      expect(least, `${key} at ${width}x${height}`).toBeGreaterThan(frame.side - 6);
    }
});
test("the peak and its scale stay clear of the caption wherever the peak falls", () => {
  const wide = [
    [700, 560],
    [740, 600],
    [768, 626],
    [800, 626],
    [860, 626],
    [900, 700],
    [1024, 446],
    [1024, 614],
    [1440, 746],
  ];
  const base = sample().years[0];
  for (const [before, on] of [
    [1, 100],
    [1, 1],
    [40000, 40000],
  ])
    for (let day = 1; day < 365; day += 2) {
      const days = new Array<number>(365).fill(0);
      days[day - 1] = before;
      days[day] = on;
      // An earlier, slightly lower crest can pass under the caption too.
      if (day > 60) days[30] = Math.floor((before + on) * 0.98);
      const y = { ...base, days, total: days.reduce((a, b) => a + b, 0) };
      const swell = scenesFor(y, true).find((s) => s.key === "swell");
      if (!swell) throw Error("Missing wave");
      for (const [width, height] of [...wide, [390, 513], [320, 320]]) {
        const { marks, lights } = render(swell.plate, y.total, width, height),
          name = `day ${day} at ${width}x${height}`;
        for (const [i, a] of marks.entries())
          for (const b of marks.slice(i + 1)) {
            const across = Math.min(a.right, b.right) - Math.max(a.left, b.left),
              down = Math.min(a.y, b.y) - Math.max(a.y - a.size * 0.72, b.y - b.size * 0.72);
            if (across > 0 && down > 0) throw Error(`${name}: ${a.text} / ${b.text}`);
          }
        // The caption is written line by line. Other labels can repeat parts of its text.
        const first = marks.findIndex((m) => swell.title.startsWith(m.text)),
          whole = `${swell.title} ${swell.copy}`;
        let last = first + 1;
        const lines = () => marks.slice(first, last);
        while (
          lines()
            .map((m) => m.text)
            .join(" ") !== whole &&
          last < marks.length
        )
          last++;
        const caption = lines();
        expect(caption.map((m) => m.text).join(" "), name).toBe(whole);
        const under = lights.filter(
          (l) => l.alpha && caption.some((m) => l.x - l.r < m.right && l.y - l.r < m.y),
        );
        expect(under.length, name).toBe(0);
      }
    }
  // A slow machine needs more than the default five seconds for this sweep.
}, 30000);
test("the calendar keeps one legible line per month at any artwork size", () => {
  const y = sample().years[0],
    days = scenesFor(y, false).find((s) => s.key === "days");
  if (!days) throw Error("Missing calendar");
  for (const [width, height] of sizes) {
    const { marks } = render(days.plate, y.total, width, height);
    const names = marks.filter((m) => months.includes(m.text));
    expect(names.length).toBe(12);
    for (const [i, name] of names.entries())
      if (i)
        expect(name.y - names[i - 1].y, `${name.text} at ${width}x${height}`).toBeGreaterThan(
          name.size * 0.75,
        );
  }
});
test("the clock spells out its hour at any artwork size", () => {
  const y = sample().years[0],
    hours = scenesFor(y, false).find((s) => s.key === "hours");
  for (const [width, height] of sizes)
    expect(
      hours && render(hours.plate, y.total, width, height).marks.map((m) => m.text),
      `${width}x${height}`,
    ).toContain("10 pm");
});

test("a peak at either end of the year still names fourteen days", () => {
  const at = (...days: number[]) => {
    const c = new Collection();
    for (const day of days) c.add({ date: new Date(2026, 0, day), session: "one" });
    return c.report("history").years[0];
  };
  const early = at(1, 2);
  expect(rolling(early.days).peak).toEqual({ start: 0, end: 13, value: 2 });
  const swell = scenesFor(early, true).find((s) => s.key === "swell");
  expect(swell?.title).toContain("Jan 1–14");
  expect(swell?.copy).toContain("2 session starts in 14 days");
  for (const [first, second] of [
    [1, 14],
    [5, 9],
    [13, 15],
    [364, 365],
  ]) {
    const { peak } = rolling(at(first, second).days);
    expect(peak.end - peak.start + 1).toBe(windowDays);
    expect(peak.value).toBe(2);
    expect(peak.start).toBeLessThanOrEqual(first - 1);
    expect(peak.end).toBeGreaterThanOrEqual(second - 1);
  }
});
