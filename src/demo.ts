import { Collection } from "./stats";
export function sample() {
  const c = new Collection();
  let seed = 17;
  function random() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  for (const year of [2025, 2026]) {
    for (let i = 0; i < (year === 2026 ? 358 : 190); i++) {
      const date = new Date(year, 0, i + 1, 12);
      if (random() < (date.getDay() % 6 === 0 ? 0.47 : 0.22)) continue;
      const hour = random() < 0.42 ? 22 : Math.floor(8 + random() * 12);
      const n = 1 + Math.floor(random() * 22);
      for (let j = 0; j < n; j++) {
        const at = new Date(year, 0, i + 1, hour - 1, j * 6);
        c.add({
          date: at,
          session: String(i),
          text: [
            "Please build a filter",
            "Can you implement search?",
            "Please add bookmarks",
            "Build a sidebar",
            "Add an export button",
            "Please fix this bug",
            "Debug this error",
            "Can you fix the timeout?",
            "Refactor the parser",
            "Please test the importer",
            "Review this change",
            "Please update the docs",
            "Research this option",
            "Deploy the service",
          ][Math.floor(random() * 14)],
          repo: ["tide-pool", "tide-pool", "ocean-map", "echo"][Math.floor(random() * 4)],
          model:
            random() < 0.15 ? "Gemini 3" : random() < (i > 162 ? 0.85 : 0.25) ? "GPT-5.4" : "Opus 4.6",
        });
      }
    }
  }
  const r = c.report("logs");
  r.zone = "UTC";
  for (const y of r.years) {
    y.prs = Math.floor(y.total / 23);
    y.commits = Math.floor(y.total / 4);
  }
  return r;
}
