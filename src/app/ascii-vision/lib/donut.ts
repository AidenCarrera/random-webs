const TUBE_RADIUS = 1;
const RING_RADIUS = 2;
const VIEW_DISTANCE = 5;
const TURN = Math.PI * 2;

const DOUGH = [255, 190, 110];
const ICING = [255, 130, 190];

/**
 * Draws a spinning donut into one-pixel-per-character image data, after
 * Andy Sloane's donut.c.
 */
export function drawDonut({ data, width, height }: ImageData, seconds: number) {
  data.fill(0);
  const depths = new Float32Array(width * height);

  const tilt = 1 + seconds * 0.7;
  const roll = seconds * 0.35;
  const [cosTilt, sinTilt] = [Math.cos(tilt), Math.sin(tilt)];
  const [cosRoll, sinRoll] = [Math.cos(roll), Math.sin(roll)];

  // Cells are taller than wide, so columns and rows need their own scale.
  const scaleY = Math.min(height, width * 0.6) * 0.64;
  const scaleX = scaleY / 0.6;
  const step = 1.4 / scaleX;

  for (let around = 0; around < TURN; around += step * 2) {
    const [cosAround, sinAround] = [Math.cos(around), Math.sin(around)];
    const ring = RING_RADIUS + TUBE_RADIUS * cosAround;
    const tube = TUBE_RADIUS * sinAround;
    const [red, green, blue] = sinAround > 0.15 ? ICING : DOUGH;

    for (let along = 0; along < TURN; along += step) {
      const [cosAlong, sinAlong] = [Math.cos(along), Math.sin(along)];
      const lift = ring * sinAlong * cosTilt - tube * sinTilt;
      const depth =
        1 / (VIEW_DISTANCE + ring * sinAlong * sinTilt + tube * cosTilt);
      const x = ring * cosAlong * cosRoll - lift * sinRoll;
      const y = ring * cosAlong * sinRoll + lift * cosRoll;

      const column = Math.round(width / 2 + scaleX * depth * x);
      const row = Math.round(height / 2 - scaleY * depth * y);
      if (column < 0 || column >= width || row < 0 || row >= height) continue;

      const cell = row * width + column;
      if (depth <= depths[cell]) continue;
      depths[cell] = depth;

      // The surface normal is the same rotation applied to the tube's circle.
      const normalLift = cosAround * sinAlong * cosTilt - sinAround * sinTilt;
      const normalY = cosAround * cosAlong * sinRoll + normalLift * cosRoll;
      const normalDepth = cosAround * sinAlong * sinTilt + sinAround * cosTilt;
      const shine = Math.max(0.12, (normalY - normalDepth) / Math.SQRT2);

      data[cell * 4] = red * shine;
      data[cell * 4 + 1] = green * shine;
      data[cell * 4 + 2] = blue * shine;
      data[cell * 4 + 3] = 255;
    }
  }
}
