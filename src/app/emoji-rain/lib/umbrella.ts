// An odd number, so both ends have the same color.
const PANELS = 7;
/** From the rim down to the hook, compared to the radius. */
export const HANDLE_LENGTH = 0.72;

/** The canopy is the top half of a circle around the origin. */
export function drawUmbrella(
  context: CanvasRenderingContext2D,
  radius: number,
  color: string,
) {
  const top = -radius;
  const hook = radius * 0.13;

  context.lineCap = "round";
  context.lineWidth = radius * 0.06;
  context.strokeStyle = "#7c4a21";
  context.beginPath();
  context.moveTo(0, top * 1.12);
  context.lineTo(0, radius * HANDLE_LENGTH);
  context.arc(hook, radius * HANDLE_LENGTH, hook, Math.PI, 0, true);
  context.stroke();

  // Panels meet at the top and end in small arches along the rim.
  const getSeam = (index: number) =>
    -Math.cos((index / PANELS) * Math.PI) * radius;
  for (let index = 0; index < PANELS; index++) {
    const left = getSeam(index);
    const right = getSeam(index + 1);
    context.fillStyle = index % 2 === 0 ? color : "#ffffff";
    context.beginPath();
    context.moveTo(0, top);
    context.bezierCurveTo(left * 0.62, top, left, top / 2, left, 0);
    context.quadraticCurveTo(
      (left + right) / 2,
      (left - right) * 0.35,
      right,
      0,
    );
    context.bezierCurveTo(right, top / 2, right * 0.62, top, 0, top);
    context.fill();
  }
}
