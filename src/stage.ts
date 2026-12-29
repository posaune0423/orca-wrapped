import { type Lights, lightsFor, shine, unitFor } from "./lights";
import { clamp, type Frame, type Ground, mix, Pen } from "./pen";
import type { Plate, Scene } from "./plates";

export type Labels = { year: string; demo: boolean; footer?: string };
export const loadType = () =>
  Promise.all(
    ["500 40px Archivo", "850 40px Archivo"].map((font) => document.fonts.load(font, "2026 Orca")),
  );

// Draws one plate, or the move between two, in any frame. Knows nothing about its host.
export class Stage {
  private scenes = new Map<Plate, Scene>();
  private pen: Pen;
  private unit: number;
  private count: number;
  constructor(
    readonly canvas: HTMLCanvasElement,
    frame: Frame,
    total: number,
    readonly labels: Labels,
    readonly logo: HTMLImageElement,
  ) {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw Error("Canvas unavailable");
    this.pen = new Pen(ctx, frame);
    this.unit = unitFor(total);
    this.count = lightsFor(total);
  }
  scene(plate: Plate) {
    let scene = this.scenes.get(plate);
    if (!scene) {
      this.pen.ground = plate.ground;
      scene = plate.build(this.pen, this.count, this.unit);
      this.scenes.set(plate, scene);
    }
    return scene;
  }
  pick(plate: Plate, x: number, y: number) {
    const scale = this.pen.frame.w;
    return this.scene(plate).pick?.(x * scale, y * this.pen.frame.h);
  }
  // A beat runs from 0, the previous scene at rest, to 1, this scene at rest.
  draw(plate: Plate, beat: number, from?: Plate, day?: number) {
    const { pen, canvas } = this,
      { ctx, frame } = pen;
    const next = this.scene(plate),
      last = from && beat < 1 ? this.scene(from) : undefined;
    // The streak is marked on the grid that is already there.
    const joined = beat < 1 && from?.key === "days" && plate.key === "streak" && Boolean(last?.pick);
    const scale = canvas.width / frame.w;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.globalAlpha = 1;
    const turn = from ? clamp(beat / 0.35) : 1;
    ctx.fillStyle = mix((from ?? plate).ground.bg, plate.ground.bg, turn);
    ctx.fillRect(0, 0, frame.w, frame.h);
    const lights: Lights = last?.lights ?? next.lights.map((light) => ({ ...light, alpha: 0 }));
    if (last && from) {
      pen.ground = from.ground;
      pen.fade = 1 - clamp(beat / 0.2);
      if (!joined) last.draw(1, {});
      pen.fade = 1;
    }
    pen.ground = plate.ground;
    if (beat > 0 || joined) next.draw(beat, { day, joined });
    shine(pen, lights, next.lights, beat);
    if (last && from) {
      pen.ground = from.ground;
      pen.fade = 1 - clamp(beat / 0.2);
      last.words(1);
      pen.fade = 1;
      pen.ground = plate.ground;
    }
    if (beat > 0) next.words(beat);
    this.masthead(turn < 0.5 && from ? from.ground : plate.ground);
  }
  private masthead(ground: Ground) {
    const { pen, labels, logo } = this,
      { ctx, frame } = pen;
    const k = frame.wide ? frame.k * (0.62 / 0.6) : frame.k,
      y = frame.wide ? 44 : 20 + 40 * k,
      size = 84 * k;
    pen.ground = ground;
    if (logo.naturalWidth) ctx.drawImage(logo, pen.left - 4, y, size, size);
    const x = pen.left + size + 18 * k;
    pen.text("Orca Wrapped", x, y + (labels.demo ? 40 : 57) * k, { size: 43 * k, weight: 700 });
    if (labels.demo)
      pen.text("Demo data", x, y + 78 * k, { size: 31 * k, weight: 500, color: ground.soft });
    pen.text(labels.year, pen.right, y + 70 * k, {
      size: 92 * k,
      weight: 850,
      expanded: true,
      align: "right",
      max: 450 * k,
    });
    if (labels.footer) {
      const base = frame.h - 54;
      pen.text(labels.footer, pen.left, base, { size: 33, weight: 500, color: ground.soft, max: 560 });
      pen.text("#OrcaWrapped", pen.right, base, { size: 36, weight: 700, align: "right" });
    }
  }
}
