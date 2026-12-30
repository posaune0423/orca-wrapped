import type { Finding } from "../findings";
import type { Told } from "../tell";
import { clock, weekend } from "./clock";
import { gap, half, rhythm, week } from "./days";
import { ask, depth, length, mix } from "./habits";
import type { Plate } from "./shared";
import { handoff, lanes, task } from "./who";

// Story scenes and exports draw from the same set of plates.
export { output, rank } from "./habits";
export type { Box, Plate, Scene } from "./shared";
export { bars, calendar, card, strata } from "./year";

export function plateOf(f: Finding, told: Told, year: number): Plate {
  switch (f.kind) {
    case "half":
      return half(f, told);
    case "week":
      return week(f, told, year);
    case "gap":
      return gap(f, told, year);
    case "rhythm":
      return rhythm(f, told);
    case "clock":
      return clock(f, told);
    case "weekend":
      return weekend(f, told);
    case "handoff":
      return handoff(f, told);
    case "task":
      return task(f, told);
    case "project":
      return lanes(f, told, year);
    case "ask":
      return ask(f, told);
    case "length":
      return length(f, told);
    case "depth":
      return depth(f, told);
    case "mix":
      return mix(f, told);
  }
}
