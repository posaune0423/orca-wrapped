import { expect, test } from "bun:test";
import { sample } from "../src/demo";
import { caption, intent, summary } from "../src/share";
import { monthShift } from "../src/story";

test("no free text may cross from private report to share fields", () => {
  const report = sample();
  const y = report.years[0];
  report.zone = "private timezone";
  for (const field of ["models", "categories", "repos", "phrases"] as const)
    y[field] = [["private@example.invalid /work/name token-123", 900]];
  for (const truncated of [false, true]) {
    report.truncated = truncated;
    const card = summary(y, report, false);
    expect(Object.keys(card).sort()).toEqual([
      "days",
      "demo",
      "history",
      "streak",
      "total",
      "truncated",
      "year",
    ]);
    const url = new URL(intent(card));
    expect([...url.searchParams]).toEqual([["text", caption(card)]]);
    expect(decodeURIComponent(url.href)).not.toMatch(/private|name|token|@|work/);
    expect(caption(card).includes("Retrieval limit reached")).toBe(truncated);
    expect(caption(card, "ja").includes("取得上限あり")).toBe(truncated);
    expect(decodeURIComponent(intent(card, "ja"))).not.toMatch(/private|name|token|@|work/);
  }
});
test("a shift needs two consecutive, untied monthly winners", () => {
  expect(monthShift([[["A", 1]], [], [["B", 1]]])).toBeUndefined();
  expect(
    monthShift([
      [
        ["A", 1],
        ["C", 1],
      ],
      [["B", 2]],
    ]),
  ).toBeUndefined();
  expect(monthShift([[["A", 3]], [["B", 2]]])).toEqual({ month: 2, from: "A", to: "B" });
});
