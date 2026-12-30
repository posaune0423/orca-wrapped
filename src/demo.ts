import { Collection, dayIndex } from "./stats";

// Two synthetic years with launches, holidays, workdays and evenings. No real records.
type Plan = {
  days: number;
  launches: [day: number, size: number, width: number][];
  breaks: [first: number, last: number][];
  base: number;
  // How far the second model has taken over on a day, from 0 to 1.
  turn: (day: number) => number;
};
const slope = (day: number, middle: number, width: number) => 1 / (1 + Math.exp((middle - day) / width));
const plans: Record<2025 | 2026, Plan> = {
  2026: {
    days: 361,
    launches: [
      [62, 13, 12],
      [165, 16, 14],
      [294, 30, 9],
    ],
    breaks: [
      [95, 101],
      [221, 237],
    ],
    base: 5,
    turn: (day) => slope(day, 150, 10),
  },
  2025: {
    days: 300,
    launches: [
      [120, 9, 13],
      [260, 10, 14],
    ],
    breaks: [
      [36, 44],
      [206, 216],
    ],
    base: 3,
    turn: () => 0.08,
  },
};
type Request = [text: string, early: number, late: number, reviewer: number];
// The last number is how strongly a request goes to the first model.
const requests: Request[] = [
  ["build a filter", 9, 6, 1],
  ["implement search", 8, 5, 1],
  ["add an export button", 8, 5, 1],
  ["fix this bug", 9, 7, 1],
  ["debug this error", 7, 6, 1],
  ["test the importer", 8, 9, 1],
  ["review this change", 4, 17, 9],
  ["refactor the parser", 7, 6, 2],
  ["research this option", 8, 8, 1.4],
  ["update the docs", 5, 4, 1],
  ["deploy the service", 4, 4, 1],
  ["continue", 3, 3, 1],
];
const work = [2, 1, 0, 0, 0, 0, 1, 3, 9, 22, 30, 21, 9, 18, 26, 24, 17, 11, 6, 7, 17, 29, 35, 15];
const rest = [9, 4, 1, 0, 0, 0, 0, 0, 1, 2, 4, 5, 4, 5, 6, 6, 5, 4, 5, 8, 16, 24, 30, 26];
const projects = (day: number): [string, number][] => [
  ["tide-pool", 34 + 30 * slope(day, 250, 8)],
  ["ocean-map", 6 + 150 * Math.exp(-(((day - 62) / 21) ** 2))],
  ["echo", day > 118 && day < 254 ? 0 : 26],
  ["kelp", 34 * slope(day, 128, 6) * (1 - slope(day, 246, 6))],
];

export function sample() {
  const c = new Collection();
  let seed = 17;
  function random() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  function choose<T>(options: readonly (readonly [T, number])[]): T {
    let at = random() * options.reduce((sum, [, weight]) => sum + weight, 0);
    for (const [value, weight] of options) {
      at -= weight;
      if (at < 0) return value;
    }
    return options[0][0];
  }
  for (const year of [2025, 2026] as const) {
    const { days, launches, breaks, base, turn } = plans[year];
    for (let i = 0; i < days; i++) {
      const date = new Date(year, 0, i + 1, 12);
      const lift = launches.reduce(
        (sum, [day, size, width]) => sum + size * Math.exp(-(((i - day) / width) ** 2)),
        0,
      );
      const sprint = launches.some(([day]) => i > day - 8 && i <= day + 3);
      const weekend = date.getDay() % 6 === 0;
      if (breaks.some(([first, last]) => i >= first && i <= last)) continue;
      if (!sprint && random() < (weekend ? 0.66 : 0.13)) continue;
      const mean = (base + lift) * (weekend ? 0.42 : 1);
      const n = Math.max(1, Math.round(mean * (0.55 + random() * 0.9)));
      const later = year === 2026 ? slope(i, 175, 20) : 0;
      const clock = (weekend ? rest : work).map((weight, hour) => [hour, weight] as const);
      const hours = Array.from({ length: Math.ceil(n / 9) }, () => choose(clock));
      for (let j = 0; j < n; j++) {
        const block = Math.floor(j / 9);
        const at = new Date(year, 0, i + 1, hours[block], (j % 9) * 6 + Math.floor(random() * 5));
        const [text, , , reviewer] = choose(
          requests.map((r) => [r, r[1] + (r[2] - r[1]) * later] as const),
        );
        const polite = choose([
          [(s: string) => `Please ${s}`, 44 - 34 * later],
          [(s: string) => `Can you ${s}?`, 14 + 4 * later],
          [(s: string) => `Now ${s}`, 42 + 30 * later],
        ]);
        const notes = "notes ".repeat(Math.floor(random() ** 2 * (30 + 40 * later)));
        const modern = turn(dayIndex(at));
        c.add({
          date: at,
          session: `${year}-${i}-${Math.floor(block / 2)}`,
          text: notes + polite(text),
          repo: choose(
            year === 2026
              ? projects(i)
              : [
                  ["tide-pool", 50],
                  ["ocean-map", 26],
                  ["echo", 24],
                ],
          ),
          model: choose([
            ["GPT-6.3-Astra", 14 + 82 * modern],
            ["Opus 5.6", (70 - 52 * modern) * reviewer],
            ["Gemini 3 Pro", 16 - 6 * modern],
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
