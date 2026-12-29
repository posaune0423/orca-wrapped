import { expect, test } from "bun:test";
import { sample } from "../src/demo";
import { duration, plateFor, timeline } from "../src/film";
import { allocate, lightsFor, unitFor } from "../src/lights";
import { lightKey, rolling, scaleFor } from "../src/plates";
import { recap } from "../src/recap";

test("a light keeps a stated value from sparse to very large years", () => {
  expect(lightKey(1, "session start")).toBe("One light per session start");
  expect(lightKey(3600, "prompt")).toBe("One light per prompt");
  expect(lightKey(3601, "prompt")).toBe("One light is about 2 prompts");
  expect(lightKey(654321, "session start")).toBe("One light is about 200 session starts");
  for (const total of [1, 2479, 3601, 91723, 654321]) {
    expect(lightsFor(total)).toBeLessThanOrEqual(3600);
    expect(Math.abs(lightsFor(total) * unitFor(total) - total)).toBeLessThanOrEqual(unitFor(total) / 2);
  }
});
test("grouping lights never adds or loses one", () => {
  for (const total of [0, 1, 7, 2479]) {
    const groups = [0.5, 0.3, 0.2].map((share) => Math.round(total * share));
    const sum = groups.reduce((a, b) => a + b, 0);
    expect(allocate(groups, 1, 3600)).toEqual(groups);
    expect(allocate(groups, 5, 3600).reduce((a, b) => a + b, 0)).toBe(Math.round(sum / 5));
  }
  expect(allocate([0, 0], 1, 10)).toEqual([0, 0]);
});
test("the crest is the largest count in any 14 days, dated by that window", () => {
  const days = new Array<number>(365).fill(0);
  days[100] = 5;
  days[113] = 4;
  days[114] = 3;
  const { values, peak } = rolling(days);
  expect(values[113]).toBe(9);
  expect(values[114]).toBe(7);
  expect(peak).toEqual({ start: 100, end: 113, value: 9 });
  expect(rolling([2, 1]).peak).toEqual({ start: 0, end: 1, value: 3 });
});
test("gridlines are whole, evenly spaced and never above the largest value", () => {
  for (const high of [1, 2, 3, 14, 318, 11766]) {
    const lines = scaleFor(high);
    expect(lines.length).toBeGreaterThan(0);
    expect(lines.every((v, i) => Number.isInteger(v) && v <= high && v === lines[0] * (i + 1))).toBe(
      true,
    );
  }
});
test("every film lasts 12 seconds and ends on the anonymous card", () => {
  const report = sample(),
    y = report.years[0];
  for (const options of [{}, { calendar: true, insights: true, git: true }]) {
    const parts = timeline(recap(y, report, true, options));
    const last = parts[parts.length - 1];
    expect(last.name).toBe("end");
    expect(last.start + last.length).toBeCloseTo(duration);
    for (const [i, part] of parts.entries())
      if (i) expect(part.start).toBeCloseTo(parts[i - 1].start + parts[i - 1].length);
  }
});
test("a dated plate needs the daily activity choice", () => {
  const report = sample(),
    y = report.years[0];
  const closed = recap(y, report, true, { insights: true, git: true }),
    open = recap(y, report, true, { calendar: true });
  expect(plateFor("total", closed).key).toBe("total");
  expect(plateFor("total", open).key).toBe("swell");
  expect(plateFor("end", open).key).toBe("end");
});
