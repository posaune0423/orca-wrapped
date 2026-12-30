import { around, type Finding, type Part, type Range, rate, weekDays } from "./findings";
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
import { kinds } from "./stats";

// Puts a finding into words. Every sentence states what was compared, when and by how much.
export type Told = { title: string; copy?: string; note?: string; hero?: string };
export type Voice = { you: string; your: string };
export const reader: Voice = { you: "you", your: "your" };
export const author: Voice = { you: "I", your: "my" };

const capital = (s: string) => s[0].toUpperCase() + s.slice(1);
export function percent(share: number) {
  const n = share * 100;
  if (n > 0 && n < 1) return "under 1%";
  if (n < 100 && n > 99) return "over 99%";
  return `${Math.round(n)}%`;
}
const within = ({ low, high }: Range, end: "low" | "high") =>
  low === high
    ? percent(low)
    : end === "low"
      ? `at least ${Math.floor(low * 100 + 1e-9)}%`
      : `at most ${Math.ceil(high * 100 - 1e-9)}%`;
export const times = (n: number) => (n >= 10 ? fmt(Math.round(n)) : n.toFixed(1).replace(/\.0$/, ""));
export const hourName = (hour: number) => `${hour % 12 || 12} ${hour % 24 < 12 ? "am" : "pm"}`;
export const span = ({ from, to }: Pick<Part, "from" | "to">) =>
  from === to ? months[from] : `${months[from]}–${months[to]}`;
export const threeHours = (h: number) => `${hourName(h)} to ${hourName((h + 3) % 24)}`;
const mean = (n: number) => (n >= 10 ? fmt(Math.round(n)) : n.toFixed(1));

const requests: Record<string, string> = {
  Build: "New builds",
  Debug: "Bug fixes",
  Test: "Testing",
  Docs: "Docs",
  Ops: "Ops work",
  Review: "Reviews",
  Research: "Research",
  Refactor: "Refactoring",
  Design: "Design",
  Other: "Everything else",
};
export const requestName = (task: string) => requests[category(task)] ?? task;

export function tell(f: Finding, year: number, one: string, { you, your }: Voice): Told {
  const many = `${one}s`,
    You = capital(you),
    Your = capital(your);
  const versus = (a: Part, b: Part) => `in ${span(b)}, ${rate(b) > rate(a) ? "up" : "down"} from`;
  switch (f.kind) {
    case "half": {
      const peak = Math.max(...f.days),
        day = dayName(year, f.days.indexOf(peak)),
        tied = f.days.filter((n) => n === peak).length > 1;
      const share = percent(f.sum / f.total);
      return {
        title: `${share === "50%" ? "Half" : `${share} of`} ${your} ${many} landed on ${count(f.top, "day")}.`,
        copy: `That is ${percent(f.top / f.active)} of ${your} ${fmt(f.active)} active days. The other ${fmt(f.active - f.top)} days share the rest.`,
        note: `${tied ? "Busiest days" : `Busiest day, ${day}`}: ${count(peak, one)}`,
      };
    }
    case "week":
      return {
        hero: `${times(f.count / f.median)}×`,
        title: `${your} usual week went into ${rangeName(year, f.start, f.end)}.`,
        copy: `${count(f.count, one)} in ${f.end - f.start + 1} days. ${Your} median active week had ${mean(f.median).replace(/\.0$/, "")}.`,
        note: `Compared with ${fmt(f.weeks)} full weeks that have records`,
      };
    case "gap": {
      const n = f.end - f.start + 1;
      return {
        title: `${n} days with no record. Then ${count(f.after, one)} in two weeks.`,
        copy: `The two weeks before the gap had ${fmt(f.before)}. It ran ${rangeName(year, f.start, f.end)}.`,
        note: `${around} days before and after. No record can also mean lost history`,
      };
    }
    case "rhythm": {
      const names = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
      const weekend = f.sums[5] + f.sums[6],
        all = f.sums.reduce((a, b) => a + b, 0);
      const averages = `${mean(f.weekday)} ${many} on an average weekday, ${mean(f.weekend)} on an average weekend day.`;
      const note = "Averages count every calendar day between the first and last record";
      if (f.day !== undefined)
        return {
          title: `${names[f.day]} was ${your} heaviest day.`,
          copy: `${mean(f.means[f.day])} ${many} on average, against ${mean(f.others ?? 0)} on the other days.`,
          note,
        };
      if (weekend === all)
        return {
          title: `${You} left weekdays empty.`,
          copy: `All ${count(all, one)} fell on weekends.`,
          note,
        };
      if (!weekend)
        return {
          title: `${You} left weekends empty.`,
          copy: `All ${count(all, one)} fell on weekdays.`,
          note,
        };
      return f.weekend > f.weekday
        ? {
            title: `Weekends beat weekdays, ${times(f.weekend / f.weekday)} to 1.`,
            copy: averages,
            note,
          }
        : {
            title: `One weekday held as much as ${times(f.weekday / f.weekend)} weekend days.`,
            copy: averages,
            note,
          };
    }
    case "clock": {
      const [a, b] = f.peaks;
      if (f.mode === "late") {
        const top = fmt(f.hours[a]);
        return {
          title: `${percent(f.share)} of ${your} ${many} came after 6 pm.`,
          copy:
            f.peaks.length > 2
              ? `${f.peaks.length} hours tied as the busiest, with ${top} each.`
              : b === undefined
                ? `${hourName(a)} was the busiest hour, with ${top}.`
                : `${hourName(a)} and ${hourName(b)} were the busiest hours, with ${top} each.`,
          note: "6 pm to 5 am, local time",
        };
      }
      // An hour beside a peak can be just as busy.
      const flat = f.peaks.some((h) =>
        f.hours.some((n, i) => [1, 23].includes(Math.abs(i - h)) && n === f.hours[h]),
      );
      return {
        title: `${Your} day peaked twice, ${flat ? "around" : "at"} ${hourName(a)} and ${hourName(b)}.`,
        copy: `${fmt(f.hours[a])} and ${fmt(f.hours[b])} ${many}. In between, ${hourName(f.low)} fell to ${fmt(f.hours[f.low])}.`,
        note: "Whole year, local time",
      };
    }
    case "weekend": {
      // A day runs from 4 am, so an hour after midnight is late.
      const later = (f.moved + 20) % 24 > (f.usual + 20) % 24;
      return {
        title: `On weekends, ${your} clock ran ${later ? "later" : "earlier"}.`,
        copy: `The busiest three hours moved from ${threeHours(f.usual)} to ${threeHours(f.moved)}. That window held ${percent(f.share)} of weekend ${many} and ${percent(f.usualShare)} on weekdays.`,
        note: "Each side is drawn as a share of its own total",
      };
    }
    case "handoff": {
      const month = monthName(f.month),
        // Months without a record lie between two recorded ones.
        holes = f.end - f.month + 1 > f.reign,
        late = f.month - f.until > 1,
        blank = f.months.slice(f.start, f.end + 1).some((m) => !m.total);
      const lead = holes ? `in ${f.reign} recorded months` : `for ${f.reign} months in a row`,
        now = span({ from: f.month, to: f.end }),
        then = span({ from: f.start, to: f.until });
      const move = (a: number, b: number) =>
        percent(a) === percent(b)
          ? `stayed at ${percent(b)}`
          : `${b < a ? "fell" : "rose"} from ${percent(a)} to ${percent(b)}`;
      return {
        title: late
          ? `${f.to} had taken over by ${month}.`
          : `${f.to} took over in ${month}${f.last && !holes ? " and kept the lead" : ""}.`,
        copy:
          f.before && f.after
            ? `It took ${percent(f.after.to)} of ${your} ${many} in ${now}, against ${percent(f.before.to)} in ${then}. ${f.from} ${move(f.before.from, f.after.from)}.`
            : `It led ${your} ${many} ${lead}, ${now}, with ${within(f.took, "low")}. In ${then} it had ${within(f.had, "high")} and ${f.from} led.`,
        note: `One column per month. Gray is every other ${f.subject === "tool" ? "agent" : "model"}${f.cut ? ", and months without a count" : ""}${blank ? ". Blank months have no record" : ""}`,
      };
    }
    case "task": {
      const name = requestName(f.task);
      return {
        title: `${name} went to ${f.model}.`,
        copy: `It got ${percent(rate(f.inside))} of these requests, and ${percent(rate(f.outside))} of every other request.`,
        note: `${fmt(f.inside.n)} of ${fmt(f.inside.of)} ${many} with a known model`,
      };
    }
    case "project": {
      const weeks = f.end - f.start + 1,
        first = weekDays(year, f.start).start,
        last = weekDays(year, f.end).end;
      const back = f.until === undefined ? 0 : weekDays(year, f.end + 1).start;
      if (f.mode === "return")
        return {
          title: `${You} came back to ${f.name} after ${weeks} weeks.`,
          copy: `Nothing there from ${rangeName(year, first, last)}, then ${count(f.count, one)} ${f.until === undefined ? "in the next eight weeks" : `from ${rangeName(year, back, f.until)}, where the records end`}.`,
          note: "Other projects went on in the meantime",
        };
      return {
        title: `${percent(f.count / f.total)} of ${f.name} happened in ${plural(weeks, "one week", `${weeks} weeks`)}.`,
        copy: `${fmt(f.count)} of its ${count(f.total, one)}, ${rangeName(year, first, last)}.`,
        note: `It led ${your} projects ${weeks === 1 ? "that week" : `in ${f.led} of those weeks`}`,
      };
    }
    case "ask": {
      const words = phraseLabel(f.phrase),
        up = rate(f.late) > rate(f.early);
      return {
        title: `${You} said “${words}” ${up ? "more" : "less"} as the year went on.`,
        copy: `${percent(rate(f.late))} of ${your} ${many} ${versus(f.early, f.late)} ${percent(rate(f.early))} in ${span(f.early)}.`,
        note: "Letter height follows the share",
      };
    }
    case "length":
      return {
        title: `${Your} prompts got ${f.longer ? "longer" : "shorter"}.`,
        copy: `${percent(rate(f.late))} ran past 200 characters ${versus(f.early, f.late)} ${percent(rate(f.early))} in ${span(f.early)}.`,
        note: "Characters include pasted text",
      };
    case "depth":
      return {
        title: `${You} used ${rate(f.late) > rate(f.early) ? "more" : "fewer"} turns per chat.`,
        copy: `${mean(rate(f.late))} prompts per chat ${versus(f.early, f.late)} ${mean(rate(f.early))} in ${span(f.early)}.`,
        note: `One turn is one prompt. ${count(f.early.of, "chat")}, then ${fmt(f.late.of)}, counted by month`,
      };
    case "mix": {
      const at = (g: number[], task: string) =>
        percent(g[kinds.indexOf(task)] / g.reduce((a, b) => a + b, 0));
      const { early, late } = f.groups,
        [from, to] = f.other ? [at(early, f.other), at(late, f.other)] : [];
      // A move too small to show in whole percent is left out.
      const counter =
        f.other && from !== to ? ` ${requestName(f.other)} went from ${from} to ${to}.` : "";
      return {
        title: `${requestName(f.task)} ${rate(f.late) > rate(f.early) ? "grew" : "shrank"} from ${percent(rate(f.early))} to ${percent(rate(f.late))}.`,
        copy: `Share of ${your} ${many}, ${span(f.early)} against ${span(f.late)}.${counter}`,
        note: "One label per prompt, from keywords",
      };
    }
  }
}
