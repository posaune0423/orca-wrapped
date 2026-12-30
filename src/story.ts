import { analyze, pick } from "./findings";
import { count, dayName, fmt, rangeName } from "./labels";
import * as plates from "./plates";
import { privateNames } from "./recap";
import { unitName } from "./share";
import { longestRun, type Year } from "./stats";
import { reader, tell } from "./tell";

// Every scene is one plate and the same facts in words, for readers who cannot see the canvas.
export type Scene = { key: string; title: string; copy: string; detail: string; plate: plates.Plate };

export const dayLabel = (y: Year, index: number) =>
  `${dayName(y.year, index)}: ${y.days[index] ? fmt(y.days[index]) : "no record"}`;

export function scenesFor(y: Year, history: boolean): Scene[] {
  const one = unitName(history),
    active = y.days.filter(Boolean).length;
  const opening = plates.strata(y.year, y.days, one);
  const scenes: Scene[] = [
    {
      key: opening.key,
      title: count(y.total, one),
      copy: `On ${count(active, "active day")} of ${y.year}.`,
      detail: `Each band is one day. The thicker the band, the more ${one}s it holds.`,
      plate: opening,
    },
  ];
  const found = pick(analyze(y, { history, names: privateNames, unknown: privateNames.model }));
  for (const finding of found) {
    const told = tell(finding, y.year, one, reader),
      plate = plates.plateOf(finding, told, y.year);
    scenes.push({
      key: plate.key,
      title: [told.hero, told.title].filter(Boolean).join(" "),
      copy: told.copy ?? "",
      detail: told.note ?? "",
      plate,
    });
  }
  const high = Math.max(...y.days),
    peaks = y.days.filter((n) => n === high).length,
    run = longestRun(y.days);
  scenes.push({
    key: "days",
    title: `Your busiest day was ${dayName(y.year, y.days.indexOf(high))}, with ${fmt(high)}.`,
    copy: `${peaks > 1 ? `It was the first of ${peaks} equal days. ` : ""}Your longest streak ran ${count(run.length, "day")}, ${rangeName(y.year, run.start, run.end)}.`,
    detail: "",
    plate: plates.calendar(y.year, y.days, one),
  });
  return scenes;
}
