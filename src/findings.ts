import { months } from "./labels";
import { drawn, leaders } from "./monthly";
import { modelMonths } from "./recap";
import { asks, kinds, lengths, sum, weekday, weekOf, weeksIn, type Year } from "./stats";

// Looks for contrasts inside one year. Every rule asks for enough records, a clear size and, for
// shares, a gap that chance would rarely produce. A year that passes none of them gets no findings.
export type Part = { from: number; to: number; n: number; of: number };
export type Finding = { strength: number } & (
  | { kind: "half"; top: number; active: number; sum: number; total: number; days: number[] }
  | {
      kind: "week";
      start: number;
      end: number;
      count: number;
      median: number;
      weeks: number;
      days: number[];
    }
  | { kind: "gap"; start: number; end: number; before: number; after: number; days: number[] }
  | {
      kind: "rhythm";
      means: number[];
      sums: number[];
      weekday: number;
      weekend: number;
      // One weekday that stands out, and the average of the other six.
      day?: number;
      others?: number;
    }
  | {
      kind: "clock";
      mode: "late" | "twice";
      hours: number[];
      peaks: number[];
      low: number;
      share: number;
    }
  | {
      kind: "weekend";
      hours: number[];
      weekend: number[];
      // First hour of the busiest three.
      usual: number;
      moved: number;
      // Left out when tied hours point both ways.
      turn?: "later" | "earlier";
      share: number;
      usualShare: number;
    }
  | {
      kind: "handoff";
      subject: "model" | "tool";
      from: string;
      to: string;
      // Both reigns, first and last month included.
      start: number;
      until: number;
      month: number;
      end: number;
      last: boolean;
      reign: number;
      months: { from: number; to: number; total: number }[];
      cut: boolean;
      // Both shares of both reigns, when the report proves them.
      before?: { from: number; to: number };
      after?: { from: number; to: number };
      // What the report always proves about the new leader's share.
      had: Range;
      took: Range;
    }
  | {
      kind: "task";
      model: string;
      task: string;
      inside: Part2;
      outside: Part2;
      rows: { task: string; mine: number; total: number }[];
    }
  | {
      kind: "project";
      mode: "return" | "focus";
      name: string;
      // Weeks, both ends included.
      start: number;
      end: number;
      count: number;
      total: number;
      led: number;
      // The last recorded day, when it cuts the eight weeks after a return short.
      until?: number;
      lanes: { name: string; weeks: number[] }[];
    }
  | { kind: "ask"; phrase: string; early: Part; late: Part }
  | {
      kind: "length";
      longer: boolean;
      early: Part;
      late: Part;
      groups: { early: number[]; late: number[] };
    }
  | { kind: "depth"; early: Part; late: Part }
  | {
      kind: "mix";
      task: string;
      early: Part;
      late: Part;
      // The request that clearly moved most in the other direction, if one did.
      other?: string;
      groups: { early: number[]; late: number[] };
    }
);
type Part2 = { n: number; of: number };
export type Range = { low: number; high: number };
export type Kind = Finding["kind"];

export const otherRequests = "All others";
const clamp = (n: number) => Math.min(1, Math.max(0, n));
export const rate = ({ n, of }: Part2) => (of ? n / of : 0);
// Two shares differ by more than three standard errors.
function apart(a: Part2, b: Part2) {
  const all = (a.n + b.n) / (a.of + b.of),
    error = Math.sqrt(all * (1 - all) * (1 / a.of + 1 / b.of));
  return error > 0 && Math.abs(rate(a) - rate(b)) / error >= 3;
}
function median(values: number[]) {
  const s = [...values].sort((a, b) => a - b),
    n = s.length;
  return (s[Math.floor((n - 1) / 2)] + s[Math.floor(n / 2)]) / 2;
}
export const monthOf = (year: number, day: number) => new Date(Date.UTC(year, 0, day + 1)).getUTCMonth();
export const monthStarts = (year: number) =>
  months.map((_, i) => (Date.UTC(year, i, 1) - Date.UTC(year, 0, 1)) / 86400000);
export function weekDays(year: number, week: number) {
  const start = week * 7 - weekday(year, 0),
    last = monthStarts(year)[11] + 30;
  return { start: Math.max(0, start), end: Math.min(last, start + 6) };
}

function half({ days, total }: Year): Finding | undefined {
  const active = days.filter(Boolean).sort((a, b) => b - a);
  if (active.length < 20 || total < 60) return;
  let top = 0,
    count = 0;
  while (count * 2 < total) count += active[top++];
  const share = top / active.length;
  if (share > 0.3) return;
  return {
    kind: "half",
    strength: 0.3 + 0.6 * clamp((0.3 - share) / 0.22),
    top,
    active: active.length,
    sum: count,
    total,
    days,
  };
}
function week({ year, days }: Year): Finding | undefined {
  const weeks = Array<number>(weeksIn(year)).fill(0);
  for (const [day, n] of days.entries()) weeks[weekOf(year, day)] += n;
  // Weeks cut short by the new year cannot stand for a typical one.
  const whole = weeks.filter((n, w) => {
    const { start, end } = weekDays(year, w);
    return n && end - start === 6;
  });
  const count = Math.max(...weeks),
    at = weeks.indexOf(count);
  if (whole.length < 8 || count < 30) return;
  const usual = median(whole),
    ratio = count / usual;
  if (ratio < 2.2) return;
  const strength = 0.25 + 0.65 * clamp(Math.log(ratio / 2.2) / Math.log(4));
  return {
    kind: "week",
    strength,
    ...weekDays(year, at),
    count,
    median: usual,
    weeks: whole.length,
    days,
  };
}
export const around = 14;
function gap({ days }: Year): Finding | undefined {
  const active = days.flatMap((n, day) => (n ? [day] : []));
  if (active.length < 30) return;
  const spans = active.slice(1).map((day, i) => ({ start: active[i] + 1, end: day - 1 }));
  const widest = spans.reduce((a, b) => (b.end - b.start > a.end - a.start ? b : a));
  const { start, end } = widest,
    length = end - start + 1;
  // Someone who works a few days a month has gaps all year. Only an unusual one is news.
  const others = spans.filter((s) => s !== widest).map((s) => s.end - s.start + 1);
  if (length < 9 || length < 2 * Math.max(...others.filter((n) => n < 9), 0)) return;
  if (others.filter((n) => n >= length * 0.7).length > 1) return;
  // Both sides need two weeks inside the records.
  if (start - around < active[0] || end + around > active[active.length - 1]) return;
  const before = sum(days.slice(start - around, start)),
    after = sum(days.slice(end + 1, end + 1 + around));
  if (after < 20 || after < before * 1.25) return;
  const strength = 0.2 + 0.35 * clamp((length - 9) / 30) + 0.25 * clamp(after / Math.max(before, 1) / 4);
  return { kind: "gap", strength, start, end, before, after, days };
}
function rhythm({ year, days, total }: Year): Finding | undefined {
  const first = days.findIndex(Boolean),
    last = days.findLastIndex(Boolean);
  if (last - first < 41 || total < 80) return;
  const sums = Array<number>(7).fill(0),
    dates = Array<number>(7).fill(0);
  for (let day = first; day <= last; day++) {
    sums[weekday(year, day)] += days[day];
    dates[weekday(year, day)]++;
  }
  const mean = (list: number[]) => sum(list.map((d) => sums[d])) / sum(list.map((d) => dates[d]));
  const work = mean([0, 1, 2, 3, 4]),
    rest = mean([5, 6]),
    means = sums.map((n, d) => n / dates[d]);
  const base = { kind: "rhythm" as const, means, sums, weekday: work, weekend: rest };
  if (rest > work * 1.25)
    return { ...base, strength: 0.5 + 0.4 * clamp((rest / Math.max(work, 0.01) - 1.25) / 2) };
  if (work > rest * 2.5)
    return { ...base, strength: 0.25 + 0.45 * clamp((work / Math.max(rest, work / 12) - 2.5) / 8) };
  const day = means.indexOf(Math.max(...means)),
    others = mean([0, 1, 2, 3, 4, 5, 6].filter((d) => d !== day));
  const alone = means.filter((n) => n >= means[day]).length === 1;
  if (alone && means[day] > others * 1.5 && sums[day] >= 40)
    return { ...base, day, others, strength: 0.3 + 0.4 * clamp((means[day] / others - 1.5) / 1.5) };
}
const hour = (h: number) => (h + 24) % 24;
const three = (hours: number[], h: number) => hours[h] + hours[hour(h + 1)] + hours[hour(h + 2)];
const apartHours = (a: number, b: number) => Math.min(hour(a - b), hour(b - a));
// The busiest three hours. Windows that overlap can tie, and the middle one stands for them.
// Ties further apart have no busiest window.
function busiest(hours: number[]) {
  const all = hours.map((_, h) => three(hours, h)),
    most = Math.max(...all),
    tied = all.flatMap((n, h) => (n === most ? [h] : []));
  const middle = tied.find((h) => tied.every((other) => apartHours(h, other) < 2));
  return middle === undefined ? undefined : { middle, tied };
}
function clock({ hours, total }: Year): Finding | undefined {
  if (total < 100) return;
  const near = (h: number) => hours[hour(h - 1)] + hours[h] + hours[hour(h + 1)];
  const first = hours.indexOf(Math.max(...hours));
  const far = hours.map((_, h) => (apartHours(h, first) >= 5 ? near(h) : 0)),
    around2 = far.indexOf(Math.max(...far));
  const second = [hour(around2 - 1), around2, hour(around2 + 1)].reduce((a, b) =>
    hours[b] > hours[a] ? b : a,
  );
  const [a, b] = [first, second].sort((x, y) => x - y);
  const between = Array.from({ length: b - a - 1 }, (_, i) => a + 1 + i),
    outside = Array.from({ length: 23 - (b - a) }, (_, i) => hour(b + 1 + i));
  // A third peak as high as the second, with a low on both sides of it.
  const falls = (list: number[], n: number) => list.some((h) => hours[h] <= 0.62 * n);
  const third = [between, outside].some((list) =>
    list.some(
      (h, i) =>
        hours[h] >= hours[second] &&
        falls(list.slice(0, i), hours[h]) &&
        falls(list.slice(i + 1), hours[h]),
    ),
  );
  const least = (list: number[]) => list.reduce((x, y) => (hours[y] < hours[x] ? y : x), list[0]);
  if (!third && between.length > 3 && outside.length > 3 && hours[second] >= 0.45 * hours[first]) {
    const low = least(between),
      wide = Math.min(near(low), near(least(outside))) / near(second);
    if (near(low) <= 0.62 * near(second) && near(least(outside)) <= 0.62 * near(second))
      return {
        kind: "clock",
        mode: "twice",
        strength: 0.35 + 0.35 * clamp(1 - wide),
        hours,
        peaks: [a, b],
        low,
        share: 0,
      };
  }
  const late = [18, 19, 20, 21, 22, 23, 0, 1, 2, 3, 4],
    share = sum(late.map((h) => hours[h])) / total;
  // Eleven of 24 hours hold 46% of an even day, so half is not yet a habit.
  if (share < 0.55) return;
  const strength = 0.3 + 0.5 * clamp((share - 0.55) / 0.4);
  const peaks = hours.flatMap((n, h) => (n === hours[first] ? [h] : []));
  return { kind: "clock", mode: "late", strength, hours, peaks, low: 0, share };
}
function weekend({ detail }: Year): Finding | undefined {
  if (!detail) return;
  const add = (rows: number[][]) => rows[0].map((_, h) => sum(rows.map((row) => row[h])));
  const hours = add(detail.grid.slice(0, 5)),
    rest = add(detail.grid.slice(5));
  if (sum(rest) < 40 || sum(hours) < 80) return;
  const weekdays = busiest(hours),
    weekends = busiest(rest);
  if (!weekdays || !weekends) return;
  const usual = weekdays.middle,
    moved = weekends.middle,
    pairs = weekdays.tied.flatMap((from) => weekends.tied.map((to) => ({ from, to })));
  const held = (h: number) => ({
    here: { n: three(rest, h), of: sum(rest) },
    there: { n: three(hours, h), of: sum(hours) },
  });
  // Every tied window has to pass, not only the one that is named.
  if (pairs.some(({ from, to }) => apartHours(from, to) < 3)) return;
  const clear = weekends.tied
    .map(held)
    .every(({ here, there }) => rate(here) - rate(there) >= 0.1 && apart(here, there));
  if (!clear) return;
  const { here, there } = held(moved);
  // A day runs from 4 am, so an hour after midnight is late.
  const later = pairs.filter(({ from, to }) => hour(to - 4) > hour(from - 4)).length;
  return {
    kind: "weekend",
    strength: 0.45 + 0.4 * clamp((rate(here) - rate(there)) / 0.35),
    hours,
    weekend: rest,
    usual,
    moved,
    turn: later === pairs.length ? "later" : later ? undefined : "earlier",
    share: rate(here),
    usualShare: rate(there),
  };
}

// Two leaders in a row, each for several recorded months. A month without a clear leader ends a run.
function handoff(
  subject: "model" | "tool",
  lead: (string | undefined)[],
  totals: number[],
  at: (name: string, month: number) => Range & { seen: number },
  least: number,
): Finding | undefined {
  type Run = { name?: string; months: number[] };
  const runs: Run[] = [];
  for (const [m, name] of lead.entries()) {
    if (!totals[m]) continue;
    const run = runs.at(-1);
    if (run && name && run.name === name) run.months.push(m);
    else runs.push({ name, months: [m] });
  }
  let best: Finding | undefined;
  for (const [i, next] of runs.entries()) {
    const previous = runs[i - 1];
    if (!previous?.name || !next.name || previous.months.length < 2 || next.months.length < 3) continue;
    const { name: from } = previous,
      { name: to } = next;
    const size = (run: Run) => sum(run.months.map((m) => totals[m]));
    if (size(previous) < least || size(next) < least) continue;
    const share = (run: Run, name: string): Range => {
      const list = run.months.map((m) => at(name, m)),
        high = sum(list.map((r, i) => Math.min(r.high, totals[run.months[i]])));
      return { low: sum(list.map((r) => r.low)) / size(run), high: high / size(run) };
    };
    const exact = (run: Run) => {
      const a = share(run, from),
        b = share(run, to);
      return a.low === a.high && b.low === b.high ? { from: a.low, to: b.low } : undefined;
    };
    // The smallest rise that the counts allow has to pass both limits.
    const had = share(previous, to),
      took = share(next, to),
      moved = took.low - had.high;
    const part = (run: Run, share: number) => ({ n: share * size(run), of: size(run) });
    if (moved < 0.1 || !apart(part(previous, had.high), part(next, took.low))) continue;
    const strength = 0.4 + 0.45 * clamp(moved / 0.6) + 0.1 * clamp((next.months.length - 3) / 5);
    if (best && best.strength >= strength) continue;
    best = {
      kind: "handoff",
      strength,
      subject,
      from,
      to,
      start: previous.months[0],
      until: previous.months[previous.months.length - 1],
      month: next.months[0],
      end: next.months[next.months.length - 1],
      last: i === runs.length - 1,
      reign: next.months.length,
      months: totals.map((total, m) => ({ from: at(from, m).seen, to: at(to, m).seen, total })),
      cut: totals.some(
        (total, m) => total && [from, to].some((name) => at(name, m).low < at(name, m).high),
      ),
      before: exact(previous),
      after: exact(next),
      had,
      took,
    };
  }
  return best;
}
export const monthTotals = ({ year, days }: Year) => {
  const totals = Array<number>(12).fill(0);
  for (const [day, n] of days.entries()) totals[monthOf(year, day)] += n;
  return totals;
};
export type Names = { model: (id: string) => string; unnamed?: string };
function models(y: Year, unknown?: (id: string) => string, unnamed?: string) {
  const spans = modelMonths(y, unknown),
    lead = leaders(spans).map((row) => (row?.name === unnamed ? undefined : row?.name));
  return handoff(
    "model",
    lead,
    monthTotals(y),
    (name, m) => {
      const span = spans.labels.get(name)?.[m];
      return { low: span?.low ?? 0, high: span?.high ?? 0, seen: drawn(span) ?? 0 };
    },
    50,
  );
}
function tools({ detail }: Year) {
  if (!detail) return;
  const { names, months: rows } = detail.tools,
    totals = months.map((_, m) => sum(rows.map((row) => row[m])));
  const lead = totals.map((_, m) => {
    const order = names.map((name, i) => ({ name, n: rows[i][m] })).sort((a, b) => b.n - a.n);
    return order[0]?.n && order[0].n !== order[1]?.n && order[0].name !== "Other"
      ? order[0].name
      : undefined;
  });
  const at = (name: string, m: number) => {
    const n = rows[names.indexOf(name)][m];
    return { low: n, high: n, seen: n };
  };
  return handoff("tool", lead, totals, at, 20);
}
function task({ detail }: Year, { model, unnamed }: Names): Finding | undefined {
  if (!detail) return;
  const { models: ids, counts, rest } = detail.tasks;
  const rows = new Map<string, number[]>();
  for (const [i, id] of ids.entries()) {
    // Models without a public name stay apart, so an export finds the same winners as the story.
    const name = model(id) === unnamed ? id : model(id),
      row = rows.get(name);
    rows.set(
      name,
      counts[i].map((n, k) => n + (row?.[k] ?? 0)),
    );
  }
  const totals = kinds.map((_, k) => rest[k] + sum(counts.map((row) => row[k]))),
    total = sum(totals);
  let best: (Finding & { kind: "task" }) | undefined;
  for (const [name, row] of rows) {
    if (model(name) === unnamed || sum(row) < 40) continue;
    for (const [k, kind] of kinds.entries()) {
      if (kind === "Other" || totals[k] < 25 || row[k] < 15) continue;
      const inside = { n: row[k], of: totals[k] },
        outside = { n: sum(row) - row[k], of: total - totals[k] };
      const more = rate(inside) - rate(outside);
      // The largest share of a request, and well above the model's share of everything else.
      if (more < 0.15 || !outside.of || !apart(inside, outside)) continue;
      // One unlisted model may hold all of the rest.
      if (rest[k] >= row[k] || [...rows].some(([other, r]) => other !== name && r[k] >= row[k]))
        continue;
      const strength = 0.4 + 0.5 * clamp((more - 0.15) / 0.4);
      if (best && best.strength >= strength) continue;
      const others = kinds
        .map((task, i) => ({ task, mine: row[i], total: totals[i] }))
        .filter((r) => r.task !== kind && r.total)
        .sort((a, b) => b.total - a.total);
      const rows4 = others.slice(0, 4),
        left = others.slice(4);
      if (left.length)
        rows4.push({
          task: otherRequests,
          mine: sum(left.map((r) => r.mine)),
          total: sum(left.map((r) => r.total)),
        });
      const list = [{ task: kind, mine: row[k], total: totals[k] }, ...rows4];
      best = { kind: "task", strength, model: name, task: kind, inside, outside, rows: list };
    }
  }
  return best;
}
function project({ year, days, detail }: Year, history: boolean): Finding | undefined {
  if (!detail) return;
  const { names, weeks, rest } = detail.projects,
    least = history ? 12 : 40;
  if (names.length < 2) return;
  const lanes = names.map((name, i) => ({ name, weeks: weeks[i] }));
  const all = rest.map((n, w) => n + sum(weeks.map((row) => row[w])));
  const first = all.findIndex(Boolean),
    last = all.findLastIndex(Boolean);
  if (last - first < 9) return;
  const seen = days.findLastIndex(Boolean);
  let best: Finding | undefined;
  const keep = (f: Finding) => {
    if (!best || f.strength > best.strength) best = f;
  };
  for (const { name, weeks: row } of lanes) {
    const total = sum(row);
    if (total < least) continue;
    const some = row.flatMap((n, w) => (n ? [w] : []));
    // A return: a long absence from this project while others went on.
    for (const [i, w] of some.slice(1).entries()) {
      const start = some[i] + 1,
        end = w - 1,
        away = end - start + 1;
      const before = sum(row.slice(0, start)),
        after = sum(row.slice(w, w + 8));
      const busy = all.slice(start, w).filter(Boolean).length;
      if (away < 5 || busy < away * 0.6 || before < least / 4 || after < least / 3) continue;
      const strength = 0.4 + 0.35 * clamp((away - 5) / 15) + 0.15 * clamp(after / total / 0.6);
      keep({
        kind: "project",
        mode: "return",
        strength,
        name,
        start,
        end,
        count: after,
        total,
        led: 0,
        until: weekDays(year, w).start + 55 > seen ? seen : undefined,
        lanes,
      });
    }
    // A focus: most of a project inside a short run of weeks.
    let start = 0,
      end = row.length - 1;
    for (let a = 0, b = 0, inside = 0; b < row.length; b++) {
      inside += row[b];
      while (inside - row[a] >= total * 0.6) inside -= row[a++];
      if (inside >= total * 0.6 && b - a < end - start) [start, end] = [a, b];
    }
    const width = end - start + 1,
      share = width / (last - first + 1);
    if (share > 0.3) continue;
    const led = row
      .slice(start, end + 1)
      .filter(
        (n, i) => rest[start + i] < n && weeks.every((other) => other === row || other[start + i] < n),
      ).length;
    if (led < width / 2) continue;
    keep({
      kind: "project",
      mode: "focus",
      strength: 0.35 + 0.4 * clamp((0.3 - share) / 0.22) + 0.1 * clamp(total / sum(all) / 0.4),
      name,
      start,
      end,
      count: sum(row.slice(start, end + 1)),
      total,
      led,
      lanes,
    });
  }
  return best;
}

// The first and second half of the months that have prompts.
function halves({ detail }: Year) {
  if (!detail) return;
  const size = detail.lengths.map(sum),
    used = size.flatMap((n, m) => (n ? [m] : []));
  if (used.length < 4) return;
  const cut = Math.ceil(used.length / 2);
  const part = (list: number[]) => (rows: number[][]) =>
    rows[0].map((_, k) => sum(list.map((m) => rows[m][k])));
  const span = (list: number[]) => ({
    from: list[0],
    to: list[list.length - 1],
    of: sum(list.map((m) => size[m])),
    chats: sum(list.map((m) => detail.chats[m])),
    add: part(list),
  });
  const early = span(used.slice(0, cut)),
    late = span(used.slice(cut));
  return early.of >= 80 && late.of >= 80 ? { early, late, detail } : undefined;
}
type Half = NonNullable<ReturnType<typeof halves>>["early"];
const part = ({ from, to, of }: Half, n: number, whole = of): Part => ({ from, to, n, of: whole });
function changes(y: Year): Finding[] {
  const found = halves(y);
  if (!found) return [];
  const { early, late, detail } = found,
    list: Finding[] = [];
  const shift = (rows: number[][]) => {
    const a = early.add(rows),
      b = late.add(rows);
    return a.map((n, i) => {
      const pair = { early: part(early, n), late: part(late, b[i]) };
      return {
        ...pair,
        i,
        moved: rate(pair.late) - rate(pair.early),
        sure: apart(pair.early, pair.late),
      };
    });
  };
  const most = <T extends { moved: number }>(rows: T[]) =>
    rows.reduce<T | undefined>(
      (a, b) => (!a || Math.abs(b.moved) > Math.abs(a.moved) ? b : a),
      undefined,
    );
  const double = (a: Part, b: Part) => Math.max(rate(a), rate(b)) >= 1.5 * Math.min(rate(a), rate(b));

  const ask = most(
    shift(detail.asks).filter((r) => r.sure && Math.abs(r.moved) >= 0.08 && double(r.early, r.late)),
  );
  if (ask)
    list.push({
      kind: "ask",
      strength: 0.4 + 0.5 * clamp((Math.abs(ask.moved) - 0.08) / 0.3),
      phrase: asks[ask.i],
      early: ask.early,
      late: ask.late,
    });

  // Prompts past 200 characters, or the other way round.
  const long = (rows: number[]) => sum(rows.slice(lengths.indexOf(200) + 1));
  const groups = { early: early.add(detail.lengths), late: late.add(detail.lengths) },
    a = part(early, long(groups.early)),
    b = part(late, long(groups.late)),
    moved = rate(b) - rate(a);
  if (Math.abs(moved) >= 0.1 && double(a, b) && apart(a, b))
    list.push({
      kind: "length",
      strength: 0.4 + 0.45 * clamp((Math.abs(moved) - 0.1) / 0.3),
      longer: moved > 0,
      early: a,
      late: b,
      groups,
    });

  if (early.chats >= 12 && late.chats >= 12) {
    const x = part(early, early.of, early.chats),
      y = part(late, late.of, late.chats),
      ratio = Math.max(rate(x) / rate(y), rate(y) / rate(x));
    if (ratio >= 1.6)
      list.push({
        kind: "depth",
        strength: 0.35 + 0.4 * clamp((ratio - 1.6) / 2.4),
        early: x,
        late: y,
      });
  }

  const other = kinds.indexOf("Other"),
    mix = shift(detail.kinds).filter((r) => r.i !== other),
    lead = most(mix.filter((r) => r.sure && Math.abs(r.moved) >= 0.08));
  if (lead) {
    const counter = most(mix.filter((r) => r.sure && r.moved * lead.moved < 0));
    list.push({
      kind: "mix",
      strength: 0.35 + 0.5 * clamp((Math.abs(lead.moved) - 0.08) / 0.3),
      task: kinds[lead.i],
      early: lead.early,
      late: lead.late,
      other: counter && kinds[counter.i],
      groups: { early: early.add(detail.kinds), late: late.add(detail.kinds) },
    });
  }
  return list;
}

// Findings of one family look at the same records, so a year shows only the best of each.
const families: Record<Kind, [family: string, limit: number]> = {
  half: ["days", 2],
  week: ["days", 2],
  gap: ["days", 2],
  rhythm: ["clock", 1],
  clock: ["clock", 1],
  weekend: ["clock", 1],
  handoff: ["models", 2],
  task: ["models", 2],
  project: ["projects", 1],
  mix: ["requests", 1],
  ask: ["words", 1],
  length: ["words", 1],
  depth: ["words", 1],
};
export const most = 6;
// Wording says less about the work than any other finding, so it only fills an empty place.
const rank = (f: Finding) => (f.kind === "ask" ? f.strength - 1 : f.strength);
export function pick(all: Finding[], limit = most) {
  const used = new Map<string, number>(),
    chosen: Finding[] = [];
  for (const f of [...all].sort((a, b) => rank(b) - rank(a))) {
    const [family, room] = families[f.kind],
      n = used.get(family) ?? 0;
    if (n >= room || chosen.length === limit) continue;
    used.set(family, n + 1);
    chosen.push(f);
  }
  // The strongest comes first. After that, neighbors come from different families where possible.
  const order: Finding[] = [];
  while (chosen.length) {
    const last = order.at(-1),
      next = chosen.findIndex((f) => !last || families[f.kind][0] !== families[last.kind][0]);
    order.push(...chosen.splice(Math.max(0, next), 1));
  }
  return order;
}
export type Scope = { history?: boolean; names: Names; unknown?: (id: string) => string };
export function analyze(y: Year, { history = false, names, unknown }: Scope): Finding[] {
  const found = [
    half(y),
    week(y),
    gap(y),
    rhythm(y),
    clock(y),
    weekend(y),
    history ? undefined : models(y, unknown, names.unnamed),
    tools(y),
    task(y, names),
    project(y, history),
    ...changes(y),
  ];
  return found.filter((f) => f !== undefined);
}
