import type { Cell } from "../cells";
import type { Ground, Line, Pen } from "../pen";
import type { Told } from "../tell";

// A plate composes one insight for any frame. The story and the exports share them.
export type Box = { x: number; y: number; w: number; h: number };
export type Scene = {
  // One block per calendar day, drawn between `under` and `over`.
  cells?: Cell[];
  under?: (beat: number) => void;
  over: (beat: number, state: State) => void;
  // The mark that carries the finding. The next page opens from it.
  focus: Box;
  pick?: (x: number, y: number) => number | undefined;
};
export type State = { day?: number };
export type Plate = {
  key: string;
  ground: Ground;
  // Longer openings play at their own speed, in milliseconds.
  pace?: number;
  build: (pen: Pen) => Scene;
};

export const small = (pen: Pen) => ({ size: 34 * pen.k, weight: 550, color: pen.ground.soft });
// Tall, narrow figures. The size is the full type size, capitals are about 0.7 of it.
export const figure = (size: number) => ({
  size,
  weight: 900,
  width: "extra-condensed" as CanvasFontStretch,
});
// Landscape pages have a column to fill, so their headline is larger.
const large = 1.45;
export function heading(
  pen: Pen,
  { hero, title, copy }: Told,
  big = pen.frame.wide ? large : 1,
  figures = 1,
): Line[] {
  const { k } = pen;
  return [
    ...(hero ? [{ ...figure(330 * k * big * figures), text: hero, at: 0.3 }] : []),
    {
      text: title,
      size: 78 * k * big,
      weight: 800,
      width: "semi-condensed" as CanvasFontStretch,
      wrap: true,
      leading: 1.02,
      gap: hero ? 44 * k * big : 0,
      at: 0.32,
    },
    ...(copy
      ? [
          {
            text: copy,
            size: 40 * k * (big > 1 ? 1.12 : 1),
            weight: 500,
            wrap: true,
            gap: 30 * k * big,
            color: pen.ground.soft,
            at: 0.42,
          },
        ]
      : []),
  ];
}
// Text above the picture in portrait and beside it in landscape. The note ends the page.
export function lay(pen: Pen, told: Told, { column = 0.34, gap = 64 } = {}) {
  const { frame, k, left, right, width, top, bottom } = pen;
  const w = frame.wide ? width * column : width;
  const note = pen.column(told.note ? [{ ...small(pen), text: told.note, wrap: true, at: 0.6 }] : [], w);
  let head = pen.column(heading(pen, told), w);
  // The headline shrinks until its longest word fits the column and the note fits under it.
  const crowded = () => head.width > w || head.height + note.height + 40 * k > bottom - top;
  if (frame.wide)
    for (let big = large; big > 0.7 && crowded(); big -= 0.1)
      head = pen.column(heading(pen, told, big), w);
  // A large figure gives way to the picture when the page is short.
  else if (told.hero)
    for (let size = 1; size > 0.6 && head.height + note.height > (bottom - top) * 0.42; size -= 0.05)
      head = pen.column(heading(pen, told, 1, size), w);
  const x = frame.wide ? left + w + width * 0.06 : left,
    y = frame.wide ? top + 14 * k : top + head.height + gap * k,
    foot = frame.wide || !told.note ? 0 : note.height + 40 * k;
  return {
    box: { x, y, w: right - x, h: bottom - foot - y } as Box,
    words(beat: number) {
      head.draw(left, top, beat);
      note.draw(left, bottom - note.height, beat);
    },
  };
}
