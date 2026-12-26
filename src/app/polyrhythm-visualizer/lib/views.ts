const TAU = Math.PI * 2;
/** How far each shape in Bloom turns per cycle. */
const BLOOM_SPIN = 0.12;
const CAMERA_DISTANCE = 3.4;

export const VIEWS = ["Circle", "Timeline", "Bloom", "3D"] as const;
export type View = (typeof VIEWS)[number];

/** Which rhythm a track belongs to, and its place among the others. */
export type Track = { count: number; index: number; total: number };

/** The free space, in units of the circle that fits in it. */
export type Stage = {
  halfWidth: number;
  position: number;
  /** Where the 3D camera is, in radians. */
  turn: number;
  tilt: number;
};

/** Measured from the middle of the stage. */
export type Spot = { x: number; y: number; scale: number };

/** How far apart the rings are. */
export const getRingGap = (total: number) =>
  Math.min(0.3, 0.76 / Math.max(1, total - 1));

const getRadius = ({ index, total }: Track) =>
  1 - (total - 1 - index) * getRingGap(total);

const onCircle = (time: number) => ({
  x: Math.sin(time * TAU),
  y: -Math.cos(time * TAU),
});

/** Follows a shape with one corner per beat, starting from the top one. */
export function onShape(count: number, time: number) {
  if (count === 1) return onCircle(time);
  const corner = Math.floor(time * count);
  const progress = time * count - corner;
  if (count === 2) {
    // Two straight sides would lie on top of each other, so these bulge.
    const side = corner === 0 ? 1 : -1;
    const y = progress * 2 - 1;
    return { x: side * (1 - y * y) * 0.55, y: side * y };
  }
  const from = onCircle(corner / count);
  const to = onCircle((corner + 1) / count);
  return {
    x: from.x + (to.x - from.x) * progress,
    y: from.y + (to.y - from.y) * progress,
  };
}

/** Every view is a way to lay out time, from 0 to 1 around the cycle. */
export const LAYOUTS: Record<
  View,
  (track: Track, time: number, stage: Stage) => Spot
> = {
  Circle: ({ index, total }, time) => {
    // The first rhythm goes on the outside, so it's on top here as well.
    const radius = 1 - index * getRingGap(total);
    const { x, y } = onCircle(time);
    return { x: x * radius, y: y * radius, scale: 1 };
  },

  Timeline: ({ index, total }, time, { halfWidth }) => ({
    x: (time * 2 - 1) * halfWidth * 0.88,
    y: (index - (total - 1) / 2) * Math.min(0.42, 1.5 / total),
    scale: 1,
  }),

  Bloom: (track, time, { position }) => {
    const radius = getRadius(track);
    const spin = position * BLOOM_SPIN * (track.index % 2 ? -1 : 1) * TAU;
    const { x, y } = onShape(track.count, time);
    return {
      x: (x * Math.cos(spin) - y * Math.sin(spin)) * radius,
      y: (x * Math.sin(spin) + y * Math.cos(spin)) * radius,
      scale: 1,
    };
  },

  "3D": (track, time, { turn, tilt }) => {
    const radius = getRadius(track) * 0.95;
    const { x, y } = onCircle(time + turn / TAU);
    // The rings widen on the way down, like a cone. The wide end takes up
    // more room, so the middle sits a little high.
    const gap = Math.min(0.32, 1.45 / track.total);
    const height = ((track.total - 1) * 0.6 - track.index) * gap;
    const depth = y * radius * Math.cos(tilt) + height * Math.sin(tilt);
    const scale = CAMERA_DISTANCE / (CAMERA_DISTANCE - depth);
    return {
      x: x * radius * scale,
      y: (y * radius * Math.sin(tilt) - height * Math.cos(tilt)) * scale,
      scale,
    };
  },
};
