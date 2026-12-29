import { count, fmt, plural, rangeName } from "./labels";
import { frameFor, grounds, series } from "./pen";
import * as plates from "./plates";
import { chapters, type Recap } from "./recap";
import { coverage, period, unitName } from "./share";
import { Stage } from "./stage";
import { daysIn, longestRun } from "./stats";

export const duration = 12;
// The closing card holds for a fixed time. The other chapters share the rest, rankings first.
const closing = 2.4;
const weights: Record<string, number> = {
  total: 1.5,
  grid: 1.3,
  streak: 1.2,
  models: 2.1,
  mix: 1.5,
  git: 1.3,
};
// Lights travel and type enters within this time. The rest of a chapter holds still.
const travel = 0.95;

export function plateFor(chapter: string, film: Recap): plates.Plate {
  const { card, calendar } = film,
    one = unitName(card.history),
    { heading } = plates;
  switch (chapter) {
    case "total": {
      const title = `${count(card.total, one, false)} this year`;
      return calendar && card.days > 1
        ? plates.swell(card.year, calendar, one, heading({ hero: fmt(card.total), title }))
        : plates.total(card, one);
    }
    case "grid": {
      const head = heading({ hero: fmt(card.days), title: count(card.days, "active day", false) });
      const all = daysIn(card.year);
      return calendar
        ? plates.calendar(card.year, calendar, one, head)
        : plates.tiles(card.days, all, head, `${fmt(card.days)} of ${all} days, in no order`);
    }
    case "streak": {
      const run = calendar && longestRun(calendar);
      const dates = run ? `, ${rangeName(card.year, run.start, run.end)}` : "";
      const head = heading({
        hero: fmt(card.streak),
        title: `${plural(card.streak, "day")} in a row${dates}`,
      });
      return calendar && run
        ? plates.calendar(card.year, calendar, one, head, run)
        : plates.tiles(card.streak, card.streak, head, "Longest run of active days", true);
    }
    case "models": {
      const rows = film.models ?? [];
      const rest = film.otherModels
        ? `Other models combined: ${fmt(film.otherModels)}, not ranked`
        : undefined;
      if (rows.length && film.monthly)
        return plates.trajectories(
          { rows, monthly: film.monthly },
          heading({ title: "Prompts by model", copy: "Running total through the year" }),
          rest,
        );
      return plates.rows(
        "models",
        grounds.abyss,
        rows.length ? rows : [["Other models combined", film.otherModels ?? 0]],
        heading({ title: "Prompts by model" }),
        rows.length ? rest : "No recognized model names",
        (i) => series[i],
      );
    }
    case "mix":
      return plates.rows(
        "mix",
        grounds.twilight,
        film.mix ?? [],
        heading({ title: "What I asked for most" }),
        film.span ? `Longest chat: about ${fmt(film.span)} min` : undefined,
      );
    case "git":
      return plates.marks(film, () => []);
    default:
      return plates.total(card, one, { stats: true });
  }
}

export function timeline(film: Recap) {
  const names = chapters(film);
  const sum = names.reduce((total, name) => total + (weights[name] ?? 0), 0);
  let start = 0;
  return names.map((name) => {
    const length = name === "end" ? closing : ((duration - closing) * weights[name]) / sum;
    const part = { name, start, length };
    start += length;
    return part;
  });
}

// Seconds on a fixed timeline. Zero and twelve are both the anonymous card, so a loop has no cut.
export function screen(canvas: HTMLCanvasElement, film: Recap, logo: HTMLImageElement) {
  const { card } = film;
  const stage = new Stage(
    canvas,
    frameFor(1080, 1350, true),
    card.total,
    { year: period(card), demo: card.demo, footer: coverage(card) },
    logo,
  );
  const parts = timeline(film).map((part) => ({ ...part, plate: plateFor(part.name, film) }));
  return (seconds: number) => {
    const found = parts.findLastIndex((part) => seconds >= part.start);
    const index = seconds >= duration ? parts.length - 1 : Math.max(0, found);
    const part = parts[index],
      previous = parts.at(index - 1);
    const beat = seconds >= duration ? 1 : (seconds - part.start) / travel;
    stage.draw(part.plate, Math.min(1, beat), previous?.plate);
  };
}
