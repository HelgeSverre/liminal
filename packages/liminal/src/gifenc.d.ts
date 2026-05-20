declare module "gifenc" {
  export function GIFEncoder(): {
    writeFrame(
      indexed: Uint8Array,
      width: number,
      height: number,
      opts?: { palette?: number[][]; delay?: number; transparent?: boolean; dispose?: number },
    ): void;
    finish(): void;
    bytes(): Uint8Array;
  };
  export function quantize(
    pixels: Uint8ClampedArray | Uint8Array,
    maxColors: number,
    opts?: { format?: "rgba4444" | "rgb444" | "rgb565" },
  ): number[][];
  export function applyPalette(
    pixels: Uint8ClampedArray | Uint8Array,
    palette: number[][],
    format?: string,
  ): Uint8Array;
}
