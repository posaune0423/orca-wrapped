import { lightsFor, unitFor } from "../src/lights";
import { frameFor, Pen } from "../src/pen";
import type { Plate } from "../src/plates";

type Mark = { text: string; x: number; y: number; size: number; left: number; right: number };
// A canvas stand-in that measures type roughly and keeps what was written.
function surface(marks: Mark[]) {
  const size = () => Number.parseFloat(state.font.match(/([\d.]+)px/)?.[1] ?? "0");
  const state = {
    font: "",
    textAlign: "left",
    measureText: (text: string) => ({ width: text.length * size() * 0.56 }),
    fillText: (text: string, x: number, y: number) => {
      const width = state.measureText(text).width,
        left = x - (state.textAlign === "right" ? width : state.textAlign === "center" ? width / 2 : 0);
      marks.push({ text, x, y, size: size(), left, right: left + width });
    },
  };
  return new Proxy(state, {
    get: (target, key) => (key in target ? Reflect.get(target, key) : () => undefined),
  }) as unknown as CanvasRenderingContext2D;
}
// Builds a plate at a size in CSS pixels and draws it at rest.
export function render(plate: Plate, total: number, width = 390, height = 690) {
  const marks: Mark[] = [];
  const pen = new Pen(surface(marks), frameFor(width, height));
  pen.ground = plate.ground;
  const scene = plate.build(pen, lightsFor(total), unitFor(total));
  scene.draw(1, {});
  scene.words(1);
  return { lights: scene.lights, marks, frame: pen.frame };
}
