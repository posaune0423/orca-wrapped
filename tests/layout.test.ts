import { expect, test } from "bun:test";
import { sample } from "../src/demo";
import { months } from "../src/labels";
import { rolling, windowDays } from "../src/plates";
import { scenesFor } from "../src/story";
import { Collection } from "../src/stats";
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
