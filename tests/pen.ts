import { frameFor, Pen } from "../src/pen";
import type { Plate } from "../src/plates";

type Mark = {
  text: string;
  x: number;
  y: number;
  size: number;
  left: number;
  right: number;
  color: string;
};
type Box = { x: number; y: number; w: number; h: number; color: string };
const stretch: Record<string, number> = { "extra-condensed": 0.6, "semi-condensed": 0.9 };
// A canvas stand-in that measures type roughly and keeps what was written and filled.
function surface(marks: Mark[], boxes: Box[]) {
  const size = () => Number.parseFloat(state.font.match(/(-?[\d.]+)px/)?.[1] ?? "0");
  const origin: [number, number][] = [[0, 0]];
  const at = () => origin[origin.length - 1];
  const state = {
    font: "",
    fontStretch: "normal",
    textAlign: "left",
    fillStyle: "",
    globalAlpha: 1,
    measureText: (text: string) => ({
      width: text.length * size() * 0.56 * (stretch[state.fontStretch] ?? 1),
      actualBoundingBoxAscent: size() * 0.7,
      actualBoundingBoxDescent: /[gjpqy,]/.test(text) ? size() * 0.2 : 0,
    }),
    save: () => origin.push([...at()]),
    restore: () => origin.pop(),
    translate: (x: number, y: number) => {
      origin[origin.length - 1] = [at()[0] + x, at()[1] + y];
    },
    fillText: (text: string, dx: number, dy: number) => {
      const [ox, oy] = at(),
        { width } = state.measureText(text);
      const x = ox + dx,
        left = x - (state.textAlign === "right" ? width : state.textAlign === "center" ? width / 2 : 0);
      marks.push({
        text,
        x,
        y: oy + dy,
        size: size(),
        left,
        right: left + width,
        color: state.fillStyle,
      });
    },
    fillRect: (x: number, y: number, w: number, h: number) => {
      if (state.globalAlpha > 0) boxes.push({ x, y, w, h, color: state.fillStyle });
    },
  };
  return new Proxy(state, {
    get: (target, key) => (key in target ? Reflect.get(target, key) : () => undefined),
  }) as unknown as CanvasRenderingContext2D;
}
// Builds a plate at a size in CSS pixels and draws it at rest.
export function render(plate: Plate, width = 390, height = 690, film = false) {
  const marks: Mark[] = [],
    boxes: Box[] = [];
  const pen = new Pen(surface(marks, boxes), frameFor(width, height, film));
  pen.ground = plate.ground;
  const scene = plate.build(pen);
  scene.under?.(1);
  scene.over(1, {});
  const texts = marks.map((m) => m.text);
  return { cells: scene.cells ?? [], focus: scene.focus, marks, boxes, texts, frame: pen.frame, pen };
}
