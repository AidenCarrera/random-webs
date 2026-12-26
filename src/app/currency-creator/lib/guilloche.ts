export const TURN = Math.PI * 2;

/** Where a point goes: `along` runs from 0 to 1, `across` from -1 to 1. */
export type Place = (along: number, across: number) => [x: number, y: number];

type Context = CanvasRenderingContext2D;

/** Strands that swing from edge to edge, like a geometric lathe cuts them. */
export function weave(
  context: Context,
  place: Place,
  { waves, strands }: { waves: number; strands: number },
) {
  const steps = Math.max(180, Math.ceil(waves * 14));
  context.beginPath();
  for (let strand = 0; strand < strands; strand++) {
    const phase = (strand / strands) * TURN;
    for (let step = 0; step <= steps; step++) {
      const along = step / steps;
      const across = Math.sin(waves * along * TURN + phase);
      const [x, y] = place(along, across);
      if (step === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    }
  }
  context.stroke();
}

/** Bends a band into a ring whose edges have petals. */
export function ring(
  [centerX, centerY]: [number, number],
  inner: number,
  outer: number,
  petals: number,
  depth: number,
): Place {
  return (along, across) => {
    const angle = along * TURN;
    const wave = 1 + depth * Math.cos(petals * angle);
    const radius =
      ((inner + outer) / 2 + ((outer - inner) / 2) * across) * wave;
    return [
      centerX + Math.cos(angle) * radius,
      centerY + Math.sin(angle) * radius,
    ];
  };
}
