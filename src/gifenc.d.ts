declare module "gifenc" {
  export function GIFEncoder(): {
    writeFrame(
      pixels: Uint8Array,
      width: number,
      height: number,
      options: {
        palette?: number[][];
        delay: number;
        repeat: number;
        transparent?: boolean;
        transparentIndex?: number;
        dispose?: number;
      },
    ): void;
    finish(): void;
    bytes(): Uint8Array<ArrayBuffer>;
  };
  export function applyPalette(data: Uint8ClampedArray, palette: number[][]): Uint8Array;
  export function quantize(data: Uint8ClampedArray, max: number): number[][];
}
