import { type Cell, move, paint } from "./cells";
import { clamp, type Frame, type Ground, glide, mix, Pen } from "./pen";
import type { Plate, Scene } from "./plates";

export type Labels = { year: string; demo: boolean; footer?: string };
export const loadType = () =>
  Promise.all(
    ["500 40px Archivo", "900 40px Archivo"].map((font) => document.fonts.load(font, "2026 Orca")),
  );

// Draws one plate, or the move between two, in any frame. Knows nothing about its host.
export class Stage {
  private scenes = new Map<Plate, Scene>();
  private pen: Pen;
  constructor(
    readonly canvas: HTMLCanvasElement,
    frame: Frame,
    readonly labels: Labels,
    readonly logo: HTMLImageElement,
  ) {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw Error("Canvas unavailable");
    this.pen = new Pen(ctx, frame);
  }
  scene(plate: Plate) {
    let scene = this.scenes.get(plate);
    this.pen.ground = plate.ground;
    if (!scene) {
      scene = plate.build(this.pen);
      this.scenes.set(plate, scene);
    }
    return scene;
  }
  pick(plate: Plate, x: number, y: number) {
    const { w, h } = this.pen.frame;
    return this.scene(plate).pick?.(x * w, y * h);
  }
  private fill(color: string) {
    const { pen } = this;
    pen.rect(0, 0, pen.frame.w, pen.frame.h, color);
  }
  private show(plate: Plate, beat: number, day?: number) {
    const scene = this.scene(plate);
    this.fill(plate.ground.bg);
    scene.under?.(beat);
    if (scene.cells) paint(this.pen, scene.cells, beat);
    scene.over(beat, { day });
    this.masthead(plate.ground);
  }
  // A beat runs from 0, the previous scene at rest, to 1, this scene at rest.
  draw(plate: Plate, beat: number, from?: Plate, day?: number) {
    const { pen, canvas } = this,
      { ctx, frame } = pen;
    const scale = canvas.width / frame.w;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.globalAlpha = 1;
    if (!from || beat >= 1) return this.show(plate, beat, day);
    const last = this.scene(from);
    if (beat <= 0) return this.show(from, 1);
    const next = this.scene(plate);
    if (last.cells && next.cells && last.cells.length === next.cells.length)
      this.regroup(from, plate, last.cells, next.cells, beat);
    else {
      // The mark that carried the last finding opens into the next page.
      this.show(from, 1);
      const t = glide(beat / 0.3),
        { x, y, w, h } = last.focus;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x * (1 - t), y * (1 - t), w + (frame.w - w) * t, h + (frame.h - h) * t);
      ctx.clip();
      this.show(plate, beat);
      ctx.restore();
    }
  }
  // Both scenes are made of the same days, so the days themselves make the change.
  private regroup(from: Plate, plate: Plate, before: Cell[], after: Cell[], beat: number) {
    const { pen } = this,
      last = this.scene(from),
      turn = clamp(beat / 0.35);
    this.fill(mix(from.ground.bg, plate.ground.bg, turn));
    this.scene(plate).under?.(beat);
    move(pen, before, after, beat);
    pen.ground = from.ground;
    pen.fade = 1 - clamp(beat / 0.14);
    if (pen.fade) last.over(1, {});
    pen.fade = 1;
    this.scene(plate).over(beat, {});
    this.masthead(turn < 0.5 ? from.ground : plate.ground);
  }
  private masthead(ground: Ground) {
    const { pen, labels, logo } = this,
      { ctx, frame } = pen;
    const k = frame.wide ? frame.k * 0.9 : frame.k,
      y = frame.wide ? 40 : 24 + 40 * k,
      size = 88 * k;
    pen.ground = ground;
    if (logo.naturalWidth) ctx.drawImage(logo, pen.left - 8 * k, y, size, size);
    const x = pen.left + size + 6 * k;
    pen.text("Orca Wrapped", x, y + (labels.demo ? 42 : 58) * k, { size: 42 * k, weight: 700 });
    if (labels.demo)
      pen.text("Demo data", x, y + 79 * k, { size: 31 * k, weight: 500, color: ground.soft });
    pen.text(labels.year, pen.right, y + 72 * k, {
      size: 84 * k,
      weight: 800,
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
