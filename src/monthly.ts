import type { Row, Year } from "./stats";

// The smallest and largest count the report allows. Equal ends mean the count is known.
export type Span = { low: number; high: number; listed?: boolean };
export const known = (span: Span | undefined) => (span && span.low === span.high ? span.low : undefined);

// A count to draw: known, or the listed part of it. A bound alone is not a count.
export const drawn = (span: Span | undefined) => known(span) ?? (span?.listed ? span.low : undefined);

// Reports keep this many rows per list. A full list may hide more names below its last row.
const cut = 10;
const add = (values: number[]) => values.reduce((a, b) => a + b, 0);
function tally(rows: Row[]) {
  const map = new Map<string, number>();
  for (const [name, n] of rows) map.set(name, (map.get(name) ?? 0) + n);
  return map;
}
function monthTotals({ year, days }: Year) {
  const totals = Array<number>(12).fill(0);
  days.forEach((n, i) => {
    totals[new Date(Date.UTC(year, 0, i + 1)).getUTCMonth()] += n;
  });
  return totals;
}

// A name missing from a full monthly list is not zero. Its count is limited by the last listed row,
// by the prompts of that month without a listed model, and by its own count for the year.
function idSpans(y: Year) {
  const annual = tally(y.models),
    lists = y.months.map(tally),
    totals = monthTotals(y);
  const full = y.months.map((rows) => rows.length >= cut);
  const last = (rows: Row[]) => Math.min(...rows.map((row) => row[1]));
  const ids = new Map<string, Span[]>();
  for (const id of new Set([annual, ...lists].flatMap((list) => [...list.keys()])))
    ids.set(
      id,
      lists.map((list, m) => {
        const n = list.get(id);
        return n === undefined
          ? { low: 0, high: full[m] ? last(y.months[m]) : 0 }
          : { low: n, high: n, listed: true };
      }),
    );
  const spare = (m: number) =>
    full[m] ? Math.max(0, totals[m] - add([...ids.values()].map((spans) => spans[m].low))) : 0;

  for (let changed = true; changed; ) {
    changed = false;
    for (const [id, spans] of ids) {
      const year = annual.get(id);
      const most = year ?? (y.models.length >= cut ? last(y.models) : 0);
      const low = add(spans.map((s) => s.low)),
        high = add(spans.map((s) => s.high));
      if (high === Infinity) continue;
      if (low > most || (year !== undefined && high < year)) {
        // The lists contradict each other. Keep what is listed and prove nothing from it.
        for (const span of spans) span.high = Infinity;
        changed = true;
        continue;
      }
      for (const [m, span] of spans.entries()) {
        if (span.low === span.high) continue;
        const least = Math.max(span.low, (year ?? 0) - add(spans.map((s, i) => (i === m ? 0 : s.high))));
        const limit = Math.min(
          span.high,
          span.low + spare(m),
          most - add(spans.map((s, i) => (i === m ? 0 : s.low))),
        );
        if (least === span.low && limit === span.high) continue;
        span.low = least;
        span.high = Math.max(least, limit);
        changed = true;
      }
    }
  }
  return { ids, spare: y.months.map((_, m) => spare(m)) };
}

// Counts per label and month. A shared label may also have an alias that no list shows.
export function monthlySpans(
  y: Year,
  label: (id: string) => string,
  shared: (label: string) => boolean,
) {
  const { ids, spare } = idSpans(y);
  const labels = new Map<string, Span[]>();
  for (const [id, spans] of ids) {
    const name = label(id);
    const sum = labels.get(name) ?? spare.map((n): Span => ({ low: 0, high: shared(name) ? n : 0 }));
    labels.set(
      name,
      sum.map((s, m) => ({
        low: s.low + spans[m].low,
        high: s.high + spans[m].high,
        listed: s.listed || spans[m].listed,
      })),
    );
  }
  return { labels, spare };
}

// The leader of each month, only when nothing outside the lists could have passed it.
export function leaders({ labels, spare }: ReturnType<typeof monthlySpans>) {
  return spare.map((hidden, m) => {
    const [first, ...others] = Array.from(labels, ([name, spans]) => ({ name, span: spans[m] })).sort(
      (a, b) => b.span.low - a.span.low,
    );
    const rival = Math.max(hidden, ...others.map((o) => o.span.high));
    return first && first.span.low > rival ? first : undefined;
  });
}
