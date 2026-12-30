import { fmt } from "./labels";
import { frameFor, grounds } from "./pen";
import * as plates from "./plates";
import { chapters, type Recap } from "./recap";
import { coverage, period, unitName } from "./share";
import { Stage } from "./stage";
import { daysIn } from "./stats";
import { author, tell } from "./tell";

export const duration = 15;
// The opening and the closing card hold for a fixed time. The other chapters share the rest.
const opening = 2.8,
  closing = 2.6;
// Ink moves within this time, in seconds. The rest of a chapter holds still.
const reveal = 1.2;

export function plateFor(chapter: string, film: Recap): plates.Plate {
  const { card, calendar } = film,
    one = unitName(card.history);
  const finding = film.findings[Number(chapter.replace("finding-", ""))];
  if (finding) return plates.plateOf(finding, tell(finding, card.year, one, author), card.year);
  switch (chapter) {
    case "total":
      return calendar && card.days > 1
        ? plates.strata(card.year, calendar, one)
        : plates.card(card, one, true);
    case "calendar":
      return plates.calendar(card.year, calendar ?? [], one, "My");
    case "days":
      return plates.bars(
        "days",
        card.days,
        daysIn(card.year),
        "One bar per day of the year, in no order",
      );
    case "streak":
      return plates.bars("streak", card.streak, card.streak, "One bar per day of the longest streak");
    case "models": {
      const rest = film.otherModels ?? 0,
        known = film.models;
      return plates.rank("models", grounds.paper, known ?? [["Other models combined", rest]], one, {
        title: "The models I asked most.",
        note: known
          ? rest
            ? `Other models combined: ${fmt(rest)}, not ranked`
            : undefined
          : "No recognized model names",
      });
    }
    case "mix":
      return plates.rank("mix", grounds.pink, film.mix ?? [], one, {
        title: "What I asked for most.",
        note: "One label per prompt, from keywords",
      });
    case "git":
      return plates.output(film);
    default:
      return plates.card(card, one);
  }
}

export function timeline(film: Recap) {
  const names = chapters(film),
    each = (duration - opening - closing) / (names.length - 2);
  let start = 0;
  return names.map((name) => {
    const length = name === "end" ? closing : name === "total" ? opening : each;
    const part = { name, start, length };
    start += length;
    return part;
  });
}

// Seconds on a fixed timeline. The first and last frames are both the closing card, so a loop has
// no cut.
export function screen(canvas: HTMLCanvasElement, film: Recap, logo: HTMLImageElement) {
  const { card } = film;
  const stage = new Stage(
    canvas,
    frameFor(1080, 1350, true),
    { year: period(card), demo: card.demo, footer: coverage(card) },
    logo,
  );
  const parts = timeline(film).map((part) => ({ ...part, plate: plateFor(part.name, film) }));
  return (seconds: number) => {
    const found = parts.findLastIndex((part) => seconds >= part.start);
    const index = seconds >= duration ? parts.length - 1 : Math.max(0, found);
    const part = parts[index],
      time = part.name === "total" ? 2 : reveal;
    const beat = seconds >= duration ? 1 : (seconds - part.start) / time;
    stage.draw(part.plate, Math.min(1, beat), parts.at(index - 1)?.plate);
  };
}
