import {
  category,
  count,
  dayName,
  fmt,
  monthName,
  months,
  phraseLabel,
  plural,
  rangeName,
} from "./labels";
import { grounds, series } from "./pen";
import * as plates from "./plates";
import { drawn, leaders, type Span } from "./monthly";
import { modelBreakdown, modelMonths } from "./recap";
import { unitName } from "./share";
import { idle, longestRun, type Row, streak, type Year } from "./stats";

// Every scene is one plate and the same facts in words, for readers who cannot see the canvas.
export type Scene = { key: string; title: string; copy: string; detail: string; plate: plates.Plate };

export function monthShift(rows: Row[][]) {
  for (let i = 1; i < rows.length; i++) {
    const previous = rows[i - 1],
      current = rows[i];
    if (
      previous[0] &&
      current[0] &&
      previous[0][0] !== current[0][0] &&
      previous[0][1] !== previous[1]?.[1] &&
      current[0][1] !== current[1]?.[1]
    )
      return { month: i + 1, from: previous[0][0], to: current[0][0] };
  }
}
const tied = (rows: Row[]) => rows[0]?.[1] === rows[1]?.[1];
const list = (rows: Row[]) => rows.map(([name, n]) => `${name} ${fmt(n)}`).join(", ");
const least = ({ low, high }: Span) => (low === high ? fmt(low) : `at least ${fmt(low)}`);
export const dayLabel = (y: Year, index: number) =>
  `${dayName(y.year, index)}: ${y.days[index] ? fmt(y.days[index]) : "no record"}`;
export function hourName(hour: number) {
  return `${hour % 12 || 12} ${hour < 12 ? "am" : "pm"}`;
}

export function scenesFor(y: Year, history: boolean): Scene[] {
  const { heading } = plates,
    one = unitName(history);
  const active = y.days.filter(Boolean).sort((a, b) => a - b);
  const n = active.length,
    high = active[n - 1],
    median = (active[Math.floor((n - 1) / 2)] + active[Math.floor(n / 2)]) / 2,
    peaks = active.filter((v) => v === high).length,
    peakDate = dayName(y.year, y.days.indexOf(high));
  const scenes: Scene[] = [];
  function add(title: string, copy: string, detail: string, plate: plates.Plate) {
    scenes.push({ key: plate.key, title, copy, detail, plate });
  }

  const opening = `Your year with AI, across ${count(n, "active day")}.`;
  add(
    count(y.total, one),
    opening,
    "",
    plates.total({ total: y.total, days: n, streak: streak(y.days) }, one, { copy: opening }),
  );

  if (n > 1) {
    const { values, peak } = plates.rolling(y.days);
    const again = values.lastIndexOf(peak.value) >= peak.end + plates.windowDays;
    const title = `Your high tide ${again ? "first came" : "was"} ${rangeName(y.year, peak.start, peak.end)}.`;
    const copy = `${count(peak.value, one)} in ${plates.windowDays} days. The crest is a running ${plates.windowDays}-day count.`;
    add(title, copy, "", plates.swell(y.year, y.days, one, heading({ title, copy })));
  }

  const peakTitle = `${plural(high, one)} ${peaks === 1 ? `on ${peakDate}` : `on each of ${peaks} days`}, your peak`;
  const peakCopy =
    n === 1
      ? "All recorded activity was on this day."
      : `Your median was ${fmt(median)} per active day.`;
  add(
    `${fmt(high)} ${peakTitle}`,
    peakCopy,
    "",
    plates.calendar(y.year, y.days, one, heading({ hero: fmt(high), title: peakTitle, copy: peakCopy })),
  );

  const run = longestRun(y.days);
  if (run.length > 1) {
    const during = y.days.slice(run.start, run.end + 1).reduce((sum, v) => sum + v, 0);
    const title = `days in a row, ${rangeName(y.year, run.start, run.end)}`;
    const copy = `${count(during, one)} during your longest streak.`;
    add(
      `${run.length} ${title}`,
      copy,
      "",
      plates.calendar(y.year, y.days, one, heading({ hero: fmt(run.length), title, copy }), run),
    );
  }

  const busiest = Math.max(...y.hours),
    hour = hourName(y.hours.indexOf(busiest)),
    ties = y.hours.filter((v) => v === busiest).length;
  const hourTitle = ties > 1 ? `${ties} hours tied for your busiest.` : `${hour} was your busiest hour.`;
  const hourCopy = `${fmt(busiest)} of your ${count(y.total, one)} fell in ${ties > 1 ? "each of them" : "it"}, local time.`;
  add(
    hourTitle,
    hourCopy,
    y.hours.map((v, h) => `${hourName(h)} ${fmt(v)}`).join(", "),
    plates.dial(y.hours, one, ties > 1 ? "Tied" : hour, heading({ title: hourTitle, copy: hourCopy })),
  );

  if (!history) {
    if (y.longest !== null) {
      const title = `${plural(y.longest, "minute")} in one chat`;
      const copy = `First prompt to last, with no gap over ${idle} minutes. This estimates elapsed time, not work.`;
      add(
        `${fmt(y.longest)} ${title}`,
        copy,
        "",
        plates.span(y.longest, heading({ hero: fmt(y.longest), title, copy })),
      );
    }
    const { models, monthly, otherModels } = modelBreakdown(y, 4, (name) => name);
    if (models) {
      const [name, value] = models[0];
      const title = `${name} ${tied(models) ? "tied for first" : "led the way"}.`;
      const copy = `${fmt(value)} of your ${count(y.total, one)} in total. ${monthly ? "Each line adds up month by month." : "Some monthly counts are missing, so bars show the whole year."}`;
      const head = heading({ title, copy }),
        rest = otherModels ? `All other models: ${fmt(otherModels)}` : undefined;
      add(
        title,
        copy,
        list(models),
        monthly
          ? plates.trajectories({ rows: models, monthly }, head, rest)
          : plates.rows("models", grounds.abyss, models, head, rest, (i) => series[i]),
      );
    }
    const byMonth = modelMonths(y, (name) => name),
      lead = leaders(byMonth);
    const shift = monthShift(lead.map((row) => (row ? [[row.name, row.span.low]] : [])));
    if (shift) {
      const { from, to } = shift,
        month = shift.month - 1;
      const at = (m: number, name: string) => byMonth.labels.get(name)?.[m] ?? { low: 0, high: 0 };
      // A model keeps its color from the previous scene. Models outside it get their own.
      const colorOf = (name: string, spare: string) =>
        series[models?.findIndex((row) => row[0] === name) ?? -1] ?? spare;
      const spans = lead.map((_, m) => [at(m, from), at(m, to)]);
      const won = at(month, to),
        before = at(month, from);
      const title = `${to} took the lead in ${monthName(month)}.`;
      const copy = `${won.low === won.high ? "" : "At least "}${count(won.low, one)} that month${
        drawn(before) === undefined
          ? `. The count for ${from} is unknown because it fell outside the top 10.`
          : `, against ${least(before)} for ${from}.`
      }`;
      add(
        title,
        copy,
        lead
          .map(
            (row, m) =>
              `${months[m]} ${row ? `${row.name} ${least(row.span)}` : y.months[m].length ? "no clear leader" : "no record"}`,
          )
          .join(", "),
        plates.crossing(
          {
            from,
            to,
            colors: [colorOf(from, "#ffffff"), colorOf(to, "#8496d8")],
            month,
            months: spans.map((pair) => [drawn(pair[0]), drawn(pair[1])]),
            note: [
              spans.flat().some((s) => drawn(s) === undefined) && "? Not in that month's top 10.",
              spans.flat().some((s) => s.listed && s.low < s.high) && "Bars count listed names.",
            ]
              .filter(Boolean)
              .join(" "),
          },
          heading({ title, copy }),
        ),
      );
    }
    const mix = y.categories.map(([name, v]): Row => [category(name), v]);
    if (mix.length) {
      const [lead, value] = mix[0];
      const title = `${lead} ${tied(mix) ? "tied for first" : "was your top request"}.`;
      const copy = `${fmt(value)} of ${count(y.total, one)}. Keywords give each prompt one label.`;
      add(title, copy, list(mix), plates.rows("mix", grounds.twilight, mix, heading({ title, copy })));
    }
    const phrases = y.phrases.map(([name, v]): Row => [phraseLabel(name), v]);
    if (phrases.length) {
      const title = tied(phrases) ? "Tied for your favorite opening." : "Your go-to way of asking.";
      const copy = `${count(phrases[0][1], one)} matched this pattern from a fixed list.`;
      add(
        `“${phrases[0][0]}” ${title}`,
        copy,
        list(phrases),
        plates.phrase(phrases, heading({ title, copy })),
      );
    }
  }
  if (y.repos.length) {
    const [repo, value] = y.repos[0],
      shown = y.repos.slice(0, 4),
      hidden = y.repos.length - shown.length;
    const title = `${repo} ${tied(y.repos) ? "tied for first" : "led your projects"}.`;
    const copy = `${fmt(value)} of ${count(y.total, one)}. Area shows each project's count.`;
    add(
      title,
      copy,
      list(y.repos),
      plates.discs(
        shown,
        heading({ title, copy }),
        hidden ? `${count(hidden, "more project")} not shown` : undefined,
      ),
    );
  }
  if (y.commits !== null || y.prs !== null) {
    const parts = [
      y.commits === null ? "" : count(y.commits, "commit"),
      y.prs === null ? "" : count(y.prs, "pull request"),
    ].filter(Boolean);
    const copy = [
      y.commits === null ? "" : "Commits match your author email on local branches.",
      y.prs === null ? "" : "Pull requests match your GitHub login.",
    ]
      .filter(Boolean)
      .join(" ");
    add(
      `${parts.join(" and ")}.`,
      copy,
      "",
      plates.marks(
        { commits: y.commits ?? undefined, prs: y.prs ?? undefined },
        heading({ title: "What you put your name on.", copy }),
      ),
    );
  }
  return scenes;
}
