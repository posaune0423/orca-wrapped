import { expect, test } from "bun:test";
import { sample } from "../src/demo";
import { analyze, type Finding, type Kind } from "../src/findings";
import { tables } from "../src/numbers";
import { inks } from "../src/pen";
import { plateOf } from "../src/plates";
import { privateNames, recap } from "../src/recap";
import { schema } from "../src/report";
import { kinds, type Report, sum } from "../src/stats";
import { author, reader, tell } from "../src/tell";
import { render } from "./pen";
import { type Batch, legacy, logs, weekender } from "./profiles";
import * as skewed from "./skewed";

// Lopsided, tied, missing and cut-off records must never turn into a claim the counts do not support.
const story = (report: Report) => {
  const y = schema.parse(report).years[0],
    history = report.source === "history";
  return analyze(y, { history, names: privateNames, unknown: privateNames.model });
};
const film = (report: Report) =>
  recap(schema.parse(report).years[0], report, false, { calendar: true, insights: true }).findings;
const only = <K extends Kind>(found: Finding[], kind: K) =>
  found.find((f): f is Finding & { kind: K } => f.kind === kind);
const words = (f: Finding | undefined, voice = reader) => {
  if (!f) return "";
  const told = tell(f, 2026, "prompt", voice);
  return [told.hero, told.title, told.copy, told.note].filter(Boolean).join(" ");
};
const everything = (report: Report) =>
  [...story(report).map((f) => words(f)), ...film(report).map((f) => words(f, author))].join("\n");
const screens = [
  [320, 326],
  [390, 690],
  [768, 626],
  [1024, 446],
  [1440, 746],
] as const;
const draw = (f: Finding | undefined, width: number, height: number) => {
  if (!f) throw Error("Missing finding");
  return render(plateOf(f, tell(f, 2026, "prompt", reader), 2026), width, height);
};

test("shares that read the same are never said to have moved", () => {
  // GPT-5 keeps 40% exactly, then goes from 40.3% to 39.7%, while GPT-6 rises from 10% to 60%.
  for (const [before, after] of [
    [400, 400],
    [403, 397],
  ]) {
    const report = logs(
      [0, 1, 2, 3, 4].flatMap((month) =>
        month < 2
          ? [
              { month, n: before, model: "gpt-5" },
              { month, n: 100, model: "gpt-6" },
              { month, n: 250, model: "opus-5" },
              { month, n: 250 - (before - 400), model: "sonnet-5" },
            ]
          : [
              { month, n: after, model: "gpt-5" },
              { month, n: 1000 - after, model: "gpt-6" },
            ],
      ),
    );
    for (const found of [story(report), film(report)])
      expect(words(only(found, "handoff"))).toContain("against 10% in Jan–Feb. GPT-5 stayed at 40%.");
  }
  // A counter-move of less than half a percent reads the same on both sides.
  const mix = only(story(sample()), "mix");
  if (!mix) throw Error("Missing mix");
  const groups = { early: [100, 0, 0, 53, 847], late: [300, 0, 0, 49, 651] };
  const text = words({ ...mix, other: "Docs", groups });
  expect(text).toStartWith("Reviews ");
  expect(text).not.toContain("5% to 5%");
});
test("a second request is named only when its own change is larger than chance", () => {
  const year = (docs: number) =>
    logs(
      [0, 1, 2, 3].flatMap((month) => [
        { month, n: month < 2 ? 100 : 300, text: "review" },
        { month, n: month < 2 ? 60 : docs, text: "write docs" },
        { month, n: month < 2 ? 840 : 700 - docs, text: "go on" },
      ]),
    );
  // 6% to 5% is 1.4 standard errors apart, and 6% to 2% is 6.5.
  expect(words(only(story(year(50)), "mix"))).toStartWith("Reviews grew from 10% to 30%.");
  expect(words(only(story(year(50)), "mix"))).not.toContain("Docs");
  expect(words(only(story(year(20)), "mix"))).toContain("Docs went from 6% to 2%.");
});
test("a project that fits in one week led that week", () => {
  const report = logs([
    ...Array.from({ length: 30 }, (_, i): Batch => ({ day: 5 + i * 7, n: 3, repo: "tide" })),
    { day: 90, n: 50, repo: "echo" },
  ]);
  const text = words(only(story(report), "project"));
  expect(text).toStartWith("100% of echo happened in one week.");
  expect(text).toEndWith("It led your projects that week");
});

test("a request has no winner while an unlisted model could hold more of it", () => {
  expect(everything(skewed.hiddenWinner())).not.toContain("Reviews went to");
  // With one model fewer every count is listed, and the real winner is named in both places.
  for (const found of [story(skewed.listedWinner()), film(skewed.listedWinner())])
    expect(only(found, "task")).toMatchObject({
      model: "GPT-6",
      task: "Review",
      inside: { n: 60, of: 100 },
    });
  // A small rest cannot change the winner, so the finding stays.
  const few = logs([
    { n: 90, model: "gpt-6", text: "review" },
    { n: 20, model: "gpt-5", text: "review" },
    ...Array.from({ length: 9 }, (_, i): Batch => ({ n: 40 + i, model: `example-${i}` })),
    { n: 10, model: "tiny", text: "review" },
  ]);
  for (const found of [story(few), film(few)])
    expect(only(found, "task")).toMatchObject({ model: "GPT-6", inside: { n: 90, of: 120 } });
});
test("requests by model add up every ID of a model before the list is cut", () => {
  const report = logs([
    { n: 45, model: "gpt-6", text: "review" },
    { n: 40, model: "gpt-5", text: "review" },
    ...Array.from({ length: 7 }, (_, i): Batch => ({ n: 50, model: `example-${i}` })),
    { n: 30, model: "openai/gpt-6", text: "review" },
  ]);
  for (const found of [story(report), film(report)])
    expect(only(found, "task")).toMatchObject({ model: "GPT-6", inside: { n: 75, of: 115 } });
});
test("a project leads only the weeks in which no unlisted project could be ahead", () => {
  expect(everything(skewed.hiddenProject())).not.toMatch(/led (?:your|my) projects/);
});

test("the annual list adds up the IDs of a model before it ranks them, in old and new reports", () => {
  for (const report of [skewed.aliases(), skewed.cutAliases(), legacy(skewed.cutAliases())]) {
    const [models] = tables(schema.parse(report).years[0]);
    expect(models.title).toBe("Models");
    expect(models.rows.slice(0, 2)).toEqual([
      ["GPT-6", 110],
      ["GPT-5", 100],
    ]);
    expect(models.rows.length).toBe(10);
    expect(recap(report.years[0], report, false, { insights: true }).models?.[0]).toEqual([
      "GPT-6",
      110,
    ]);
  }
});

test("a year inside one day states its real share", () => {
  const f = only(story(skewed.oneDay()), "half");
  expect(words(f)).toStartWith("98% of your prompts landed on 1 day.");
  expect(words(only(film(skewed.oneDay()), "half"), author)).toStartWith("98% of my prompts");
  // Close to half is still called half.
  expect(words(only(story(sample()), "half"))).toStartWith("Half your prompts landed on");
});
test("labels beside a short stack stay on the page and clear of each other", () => {
  const f = only(story(skewed.oneDay()), "half");
  for (const [width, height] of screens) {
    const { marks, pen } = draw(f, width, height),
      where = `${width}x${height}`;
    expect(
      marks.filter((m) => m.size < 20 * pen.k).map((m) => m.text),
      where,
    ).toEqual([]);
    for (const [i, a] of marks.entries()) {
      expect(a.y, `${where} ${a.text}`).toBeLessThanOrEqual(pen.bottom + 6);
      for (const b of marks.slice(i + 1))
        if (a.left < b.right && b.left < a.right)
          expect(
            a.y <= b.y - b.size * 0.7 || b.y <= a.y - a.size * 0.7,
            `${where}: “${a.text}” meets “${b.text}”`,
          ).toBe(true);
    }
  }
});

test("records on one side of the week are said plainly, never as a ratio to nothing", () => {
  expect(words(only(story(skewed.saturdays()), "rhythm"))).toStartWith(
    "You left weekdays empty. All 90 prompts fell on weekends.",
  );
  expect(everything(skewed.saturdays())).not.toMatch(/∞|NaN|Infinity/);
});

test("tied hours and days claim no shift, peak or favorite that need not exist", () => {
  expect(only(story(skewed.tiedWindows()), "weekend")).toBeUndefined();
  expect(words(only(story(skewed.tiedHour()), "clock"))).toContain(
    "8 pm and 9 pm were the busiest hours, with 50 each.",
  );
  expect(words(only(story(skewed.threePeaks()), "clock"))).not.toContain("peaked twice");
  expect(words(only(story(skewed.tiedDays()), "rhythm"))).not.toContain("heaviest day");
});
test("a clear weekend shift survives ties between overlapping hours", () => {
  // All prompts of a side share one hour, so three windows tie on each side.
  const f = only(
    story(
      logs([
        { day: 5, hour: 9, n: 100 },
        { day: 10, hour: 22, n: 50 },
      ]),
    ),
    "weekend",
  );
  expect(words(f)).toContain(
    "your clock ran later. The busiest three hours moved from 8 am to 11 am to",
  );
});

test("every tied window has to support a weekend shift and its direction", () => {
  // Weekends tie at 6 pm and 7 pm. Only the first window is rare on weekdays.
  const hourly = (day: number, usual: number, others: Record<number, number>) =>
    Array.from({ length: 24 }, (_, hour): Batch => ({ day, hour, n: others[hour] ?? usual }));
  const partly = logs([
    ...hourly(5, 5, { 8: 60, 18: 0, 19: 0, 20: 20, 21: 30 }),
    ...hourly(10, 3, { 18: 10, 19: 10, 20: 10, 21: 10 }),
  ]);
  expect(only(story(partly), "weekend")).toBeUndefined();
  // Windows around 4 am tie, and lie at the end of one day and the start of the next.
  const night = logs([
    { day: 5, hour: 4, n: 100 },
    { day: 10, hour: 22, n: 50 },
  ]);
  const text = words(only(story(night), "weekend"));
  expect(text).toStartWith("On weekends, your busiest hours moved.");
  expect(text).not.toMatch(/earlier|later/);
});

test("months without records are never counted as months in a row", () => {
  for (const report of [skewed.holes(), skewed.crowdedHoles(), legacy(skewed.crowdedHoles())])
    for (const found of [story(report), film(report)]) {
      const text = words(only(found, "handoff"));
      expect(text).toStartWith("GPT-6 had taken over by April.");
      expect(text).not.toMatch(/in a row|kept the lead/);
      expect(text).toContain("Blank months have no record");
    }
  const text = words(only(story(skewed.crowdedHoles()), "handoff"));
  expect(text).toContain("It led your prompts in 3 recorded months, Apr–Nov, with at least 57%.");
  expect(text).toContain("In Jan–Feb it had 0% and GPT-5 led.");
});
test("light type on the page of a new leader stands on ink, also beside blank months", () => {
  for (const report of [skewed.holes(), skewed.crowdedHoles(), sample()])
    for (const [width, height] of screens) {
      const { marks, boxes } = draw(only(story(report), "handoff"), width, height);
      const solid = boxes.filter((b) => b.color === inks.cobalt || b.color === inks.coral);
      for (const m of marks.filter((m) => m.color === inks.white))
        for (const x of [m.left + 1, (m.left + m.right) / 2, m.right - 1])
          for (const y of [m.y, m.y - m.size * 0.7])
            expect(
              solid.some(
                (b) => x >= b.x - 1 && x <= b.x + b.w + 1 && y >= b.y - 1 && y <= b.y + b.h + 1,
              ),
              `${width}x${height}: “${m.text}” at ${x}, ${y}`,
            ).toBe(true);
    }
});

test("no name on the page of a new leader is cut short, however narrow its months are", () => {
  // Two months, then nine. Three other models leave the leaders about half of the ink.
  const months = Array.from({ length: 11 }, (_, month) => month);
  for (const holes of [false, true]) {
    const report = logs(
      months
        .filter((m) => !holes || ![1, 4, 6, 8].includes(m))
        .flatMap((month) => [
          { month, n: 60, model: month < 3 ? "gpt-5.1-codex-max" : "gpt-5.3-codex-spark" },
          ...["gpt-6", "opus-5", "sonnet-5"].map((model) => ({ month, n: 25, model })),
        ]),
    );
    for (const [width, height] of screens) {
      const { texts } = draw(only(story(report), "handoff"), width, height);
      expect(texts.filter((text) => text.includes("…"))).toEqual([]);
    }
  }
});

test("very long chats draw a bounded number of squares inside the page", () => {
  const depth = only(story(weekender()), "depth");
  if (!depth) throw Error("Missing depth");
  for (const n of [350, 6000, 1e7])
    for (const [width, height] of screens) {
      const late = { ...depth.late, n, of: 12 },
        { boxes, texts, pen } = draw({ ...depth, late }, width, height);
      expect(boxes.length).toBeLessThan(1000);
      for (const box of boxes) {
        expect(box.y + box.h).toBeLessThanOrEqual(pen.bottom + 6);
        expect(box.x + box.w).toBeLessThanOrEqual(pen.right + 6);
      }
      if (n > 1e4) expect(texts.join(" ")).toContain("per square");
    }
});

test("a return counts eight weeks only when eight weeks were recorded", () => {
  const late = words(only(story(skewed.lateReturn()), "project"));
  expect(late).toContain("then 37 prompts from Dec 28–30, where the records end.");
  const cut = words(only(story(skewed.cutReturn()), "project"));
  expect(cut).toContain("then 37 prompts from Jun 29 – Jul 1, where the records end.");
  expect(words(only(story(skewed.fullReturn()), "project"))).toContain("in the next eight weeks.");
  for (const text of [late, cut]) expect(text).not.toContain("eight weeks");
});
test("a gap needs two recorded weeks on both sides", () => {
  expect(only(story(skewed.lateStart()), "gap")).toBeUndefined();
  expect(only(story(skewed.earlyStop()), "gap")).toBeUndefined();
});

test("a change of leader must be larger than chance, for models and agents", () => {
  for (const report of [skewed.modest(), legacy(skewed.modest()), skewed.modestAgents()])
    for (const found of [story(report), film(report)]) expect(only(found, "handoff")).toBeUndefined();
  // The same shares in twelve times as many prompts are more than three standard errors apart.
  const many = logs(
    [0, 1, 2, 3, 4].flatMap((month) => [
      { month, n: (month < 2 ? 14 : 11) * 12, model: "gpt-5" },
      { month, n: (month < 2 ? 11 : 14) * 12, model: "gpt-6" },
    ]),
  );
  expect(words(only(story(many), "handoff"))).toContain("It took 56% of your prompts in Mar–May");
});

test("a change of requests names another request only when that one moved the other way", () => {
  const report = logs(
    [0, 1, 2, 3].map((month) => ({ month, n: 100, text: month < 2 ? "review" : "go on" })),
  );
  const text = words(only(story(report), "mix"));
  expect(text).toStartWith(
    "Reviews shrank from 100% to 0%. Share of your prompts, Jan–Feb against Mar–Apr.",
  );
  expect(text).not.toContain("went from");
  expect(words(only(story(sample()), "mix"))).toContain("went from");
});

// The lists of 0.3.1, which were cut to ten IDs before the IDs of one model were added up.
function uncombined(report: Report, batches: Batch[]) {
  const old = legacy(report),
    y = old.years[0];
  const top = (list: Batch[]) => {
    const totals = new Map<string, number>();
    for (const { model, n } of list) if (model && n) totals.set(model, (totals.get(model) ?? 0) + n);
    return [...totals].sort((a, b) => b[1] - a[1]).slice(0, 10);
  };
  y.models = top(batches);
  y.months = y.months.map((_, m) => top(batches.filter((b) => b.month === m)));
  return old;
}
test("no claim about models contradicts the full record, however much a report leaves out", () => {
  let seed = 23;
  const random = (n: number) => {
    seed = (seed * 16807) % 2147483647;
    return seed % n;
  };
  const names = ["GPT-5", "GPT-6", "Opus 5", ...Array.from({ length: 9 }, (_, i) => `example-${i}`)];
  const ids: Record<string, string[]> = {
    "GPT-5": ["gpt-5", "openai/gpt-5"],
    "GPT-6": ["gpt-6", "openai/gpt-6"],
    "Opus 5": ["opus-5", "claude-opus-5"],
  };
  let winners = 0,
    leads = 0,
    bounded = 0;
  for (let round = 0; round < 100; round++) {
    // Some years have two leaders close to each other, and some a small model that only reviews.
    const close = round % 3 === 0,
      specialist = round % 3 === 1,
      fans = 12 + random(70),
      gap = random(30);
    const size = (name: string, month: number, review: boolean) => {
      if (name === (month < 2 ? "GPT-5" : "GPT-6")) return 6 + random(8) + (close ? 0 : gap);
      if (close) return name.startsWith("GPT") ? 5 + random(4) : random(2);
      if (specialist && name === "example-0") return review ? 4 + random(4) : 0;
      if (specialist) return review ? (name === "example-1" ? 3 + random(3) : 0) : 5 + random(14);
      return random(review && name === names[round % 5] ? fans : 8);
    };
    const batches: Batch[] = [],
      truth: { name: string; month: number; review: boolean; n: number }[] = [];
    for (let month = 0; month < 6; month++)
      for (const name of names)
        for (const review of [true, false]) {
          const n = size(name, month, review);
          if (n) truth.push({ name, month, review, n });
          for (const [i, model] of (ids[name] ?? [name]).entries()) {
            const part = ids[name] ? (i ? Math.floor(n / 3) : n - Math.floor(n / 3)) : n;
            batches.push({ month, n: part, model, text: review ? "review" : "go on" });
          }
        }
    const count = (match: (t: (typeof truth)[number]) => boolean) =>
      sum(truth.filter(match).map((t) => t.n));
    const report = logs(batches),
      old = uncombined(report, batches);
    const annual = names
      .map((name): [string, number] => [name, count((t) => t.name === name)])
      .sort((a, b) => b[1] - a[1]);
    const [first] = tables(report.years[0])[0].rows;
    expect(annual).toContainEqual(first);
    expect(first[1]).toBe(annual[0][1]);
    for (const found of [report, old].flatMap((r) => [story(r), film(r)])) {
      const task = only(found, "task");
      if (task?.task === kinds[0]) {
        winners++;
        for (const name of names.filter((name) => name !== task.model))
          expect(count((t) => t.review && t.name === name)).toBeLessThan(task.inside.n);
        expect(task.inside.n).toBe(count((t) => t.review && t.name === task.model));
      }
      const lead = only(found, "handoff");
      if (!lead) continue;
      leads++;
      if (!lead.after) bounded++;
      const share = (from: number, to: number) => {
        const inside = (t: { month: number }) => t.month >= from && t.month <= to;
        return { n: count((t) => inside(t) && t.name === lead.to), of: count(inside) };
      };
      const a = share(lead.start, lead.until),
        b = share(lead.month, lead.end),
        all = (a.n + b.n) / (a.of + b.of);
      const z = (b.n / b.of - a.n / a.of) / Math.sqrt(all * (1 - all) * (1 / a.of + 1 / b.of));
      expect(z).toBeGreaterThanOrEqual(3);
    }
  }
  expect(winners).toBeGreaterThan(10);
  expect(leads).toBeGreaterThan(30);
  // Some of them rest on a lowest and a highest share alone.
  expect(bounded).toBeGreaterThan(5);
});
