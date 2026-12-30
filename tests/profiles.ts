import { Collection, type Input, type Report } from "../src/stats";

// Synthetic years that differ in the ways the findings look for. No real records.
type Turn = Omit<Input, "date" | "session"> & { hour?: number; session?: string };
function build(
  source: Report["source"],
  days: number,
  // The records of one day: how many, and what each of them is.
  plan: (day: number, weekday: number, random: () => number) => Turn[],
  year = 2026,
): Report {
  const c = new Collection();
  let seed = 11;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let day = 0; day < days; day++) {
    const weekday = (new Date(year, 0, day + 1).getDay() + 6) % 7;
    for (const [i, { hour = 10, session, ...rest }] of plan(day, weekday, random).entries())
      c.add({ ...rest, session: session ?? `${day}`, date: new Date(year, 0, day + 1, hour, i % 60) });
  }
  const report = c.report(source);
  report.zone = "UTC";
  return report;
}
const repeat = (n: number, turn: (i: number) => Turn) =>
  Array.from({ length: Math.max(0, Math.round(n)) }, (_, i) => turn(i));

// Records with a month, or an exact day of the year, and as many copies as needed.
export type Batch = Partial<Input> & { month?: number; day?: number; hour?: number; n: number };
export function logs(batches: Batch[], source: Report["source"] = "logs") {
  const c = new Collection();
  for (const { month = 0, day = 1, hour = 12, n, ...rest } of batches)
    for (let i = 0; i < n; i++)
      c.add({
        session: `${month}-${day}`,
        text: "go on",
        ...rest,
        date: new Date(2026, month, day, hour),
      });
  return c.report(source);
}

// Weekend evenings, one model all year, requests that move from building to testing and chats that
// grow from two prompts to six.
export const weekender = () =>
  build("logs", 300, (day, weekday, random) =>
    repeat(weekday > 4 ? 9 : random() < 0.6 ? 2 : 0, (i) => ({
      hour: weekday > 4 ? 20 + (i % 3) : 8 + (i % 3),
      session: `${day}-${Math.floor(i / (day < 150 ? 2 : 6))}`,
      text: random() < (day < 150 ? 0.15 : 0.5) ? "test the page" : "build a page",
      model: "claude-opus-5-6",
      repo: "reef",
    })),
  );
// Evenings only, a long break in spring, and one project that fills six weeks.
export const sprinter = () =>
  build("logs", 330, (day, weekday, random) => {
    if (day > 85 && day < 112) return [];
    const push = day > 200 && day < 242;
    if (weekday > 4 && !push)
      return random() < 0.2 ? [{ hour: 21, text: "add a note", repo: "tide" }] : [];
    return repeat(push ? 14 : day >= 112 && day < 126 ? 9 : 3, (i) => ({
      hour: 18 + (i % 5),
      text: `${"x".repeat(random() < (day < 160 ? 0.5 : 0.1) ? 260 : 30)} add a page`,
      model: i % 3 ? "gpt-6.3-astra" : "claude-opus-5-6",
      repo: push ? "lagoon" : "tide",
    }));
  });
// What the sidebar sees: session starts, agents and projects, without any prompt text.
export const sidebar = () =>
  build("history", 250, (day, weekday) =>
    weekday > 4
      ? []
      : repeat(weekday === 3 ? 3 : 1, (i) => ({
          hour: 9 + ((day * 5 + i * 4) % 9),
          tool: day < 120 ? "Codex" : "Claude Code",
          repo: day < 60 || day > 170 ? "reef" : "tide",
        })),
  );
// The same few prompts every day of the year. Nothing stands out.
export const even = () =>
  build("logs", 365, (day) =>
    repeat(3, (i) => ({
      hour: (day * 7 + i * 8) % 24,
      text: ["build a page", "fix the page", "test the page"][i],
      model: ["claude-opus-5-6", "gpt-6.3-astra", "gemini-3-pro"][(day + i) % 3],
      repo: ["reef", "tide"][(day + i) % 2],
    })),
  );
export const sparse = () =>
  build("logs", 40, (day) =>
    day % 9 ? [] : [{ text: "build a page", model: "claude-opus-5-6", repo: "reef" }],
  );

// A report as version 0.3.1 wrote it: the same counts without the added detail.
export function legacy(report: Report): Report {
  const copy = structuredClone(report);
  for (const y of copy.years) delete y.detail;
  return copy;
}
