import { Collection, dayIndex } from "./stats";

// A synthetic year with launches, holidays, workdays and evenings. No real records.
const launches = { 2026: [62, 165, 292], 2025: [120, 260] };
const size = [0.62, 0.8, 1.15];
const breaks = { 2026: [98, 226, 227, 228], 2025: [40, 210, 211] };
const requests: [string, number][] = [
  ["Please build a filter", 9],
  ["Can you implement search?", 8],
  ["Add an export button", 7],
  ["Build a sidebar", 6],
  ["Please fix this bug", 9],
  ["Debug this error", 7],
  ["Can you fix the timeout?", 5],
  ["Please test the importer", 11],
  ["Review this change", 10],
  ["Refactor the parser", 7],
  ["Research this option", 9],
  ["Please update the docs", 5],
  ["Deploy the service", 4],
  ["Why is this slow?", 5],
  ["Continue", 3],
];
const clock = [2, 1, 0, 0, 0, 0, 1, 3, 9, 22, 30, 21, 9, 18, 26, 24, 17, 11, 7, 9, 19, 31, 38, 17];
export function sample() {
  const c = new Collection();
  let seed = 17;
  function random() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  function pick<T>(options: readonly (readonly [T, number])[]): T {
    let at = random() * options.reduce((sum, [, weight]) => sum + weight, 0);
    for (const [value, weight] of options) {
      at -= weight;
      if (at < 0) return value;
    }
    return options[0][0];
  }
  for (const year of [2025, 2026] as const) {
    for (let i = 0; i < (year === 2026 ? 361 : 300); i++) {
      const date = new Date(year, 0, i + 1, 12);
      const near = launches[year].reduce(
        (sum, day, k) => sum + size[k] * Math.exp(-(((i - day) / (13 + 5 * k)) ** 2)),
        0,
      );
      const sprint = launches[year].some((day) => i > day - 8 && i <= day + 2);
      const weekend = date.getDay() % 6 === 0;
      if (breaks[year].some((day) => Math.abs(i - day) < 5)) continue;
      if (!sprint && random() < (weekend ? 0.72 : 0.13)) continue;
      const mean = (year === 2026 ? 5 + 21 * near : 3 + 9 * near) * (weekend ? 0.45 : 1);
      const n = Math.max(1, Math.round(mean * (0.55 + random() * 0.9)));
      const hours = Array.from({ length: Math.ceil(n / 9) }, () =>
        pick(clock.map((weight, hour) => [hour, weight] as const)),
      );
      for (let j = 0; j < n; j++) {
        const block = Math.floor(j / 9);
        const at = new Date(year, 0, i + 1, hours[block], (j % 9) * 6 + Math.floor(random() * 5));
        const modern = year === 2026 ? 1 / (1 + Math.exp((150 - dayIndex(at)) / 12)) : 0;
        c.add({
          date: at,
          session: `${year}-${i}`,
          text: pick(requests),
          repo: pick([
            ["tide-pool", 46],
            ["ocean-map", 27],
            ["echo", 17],
            ["kelp", 10],
          ]),
          model: pick([
            ["GPT-5.4", 12 + 66 * modern],
            ["Opus 4.6", 68 - 44 * modern],
            ["Gemini 3", 20 - 4 * modern],
          ]),
        });
      }
    }
  }
  const r = c.report("logs");
  r.zone = "UTC";
  for (const y of r.years) {
    y.prs = Math.floor(y.total / 31);
    y.commits = Math.floor(y.total / 5);
  }
  return r;
}
