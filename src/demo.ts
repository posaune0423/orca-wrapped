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
            "バグを修正して",
            "原因を調べてください",
            "レビューお願い",
            "機能を実装してほしい",
            "テストして",
            "修正して",
            "ここを直して",
          ][Math.floor(random() * 7)],
          repo: ["tide-pool", "tide-pool", "ocean-map", "echo"][Math.floor(random() * 4)],
          model:
            random() < 0.15 ? "Gemini 3" : random() < (i > 162 ? 0.85 : 0.25) ? "GPT-5.4" : "Opus 4.6",
        });
      }
    }
  }
  const r = c.report("logs");
  for (const y of r.years) {
    y.prs = Math.floor(y.total / 23);
    y.commits = Math.floor(y.total / 4);
  }
  return r;
}
