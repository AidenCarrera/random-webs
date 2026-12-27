import { getScreenAxes } from "./cloud";
import type { Hit, Surface } from "./museum";
import { dot, type Vec3 } from "./solids";

export const WHITE: Vec3 = [255, 255, 255];
export const RED: Vec3 = [255, 36, 30];
export const GREEN: Vec3 = [90, 255, 140];

/** Warm up close and cool far away. */
const SPECTRUM: Vec3[] = [
  [255, 94, 58],
  [255, 210, 70],
  [70, 255, 170],
  [60, 180, 255],
  [140, 90, 255],
];
const SPECTRUM_RANGE = 17;

/** The building stays dim, so whatever stands in it stands out. */
const BRIGHTNESS: Record<Surface["kind"], number> = {
  wall: 0.85,
  floor: 0.6,
  ceiling: 0.45,
  exhibit: 1,
  beacon: 1,
  exit: 1,
};

export const mix = (a: Vec3, b: Vec3, share: number) =>
  a.map((part, i) => part + (b[i] - part) * share) as Vec3;

export const scale = (color: Vec3, amount: number) =>
  color.map((part) => part * amount) as Vec3;

export function getSpectrumColor(distance: number) {
  const share = Math.min(0.999, distance / SPECTRUM_RANGE);
  const place = share * (SPECTRUM.length - 1);
  const [from, to] = SPECTRUM.slice(Math.floor(place));
  return from.map((part, i) => part + (to[i] - part) * (place % 1)) as Vec3;
}

/** Picks a random direction in a cone around another one. */
export function aimWithin(forward: Vec3, spread: number): Vec3 {
  const { right, up } = getScreenAxes(forward);
  const angle = Math.random() * Math.PI * 2;
  const offset = Math.sqrt(Math.random()) * Math.tan(spread);
  const x = Math.cos(angle) * offset;
  const y = Math.sin(angle) * offset;
  const length = Math.hypot(1, offset);
  return forward.map(
    (part, i) => (part + right[i] * x + up[i] * y) / length,
  ) as Vec3;
}

export function aimAnywhere(): Vec3 {
  const z = Math.random() * 2 - 1;
  const angle = Math.random() * Math.PI * 2;
  const flat = Math.sqrt(1 - z * z);
  return [Math.cos(angle) * flat, Math.sin(angle) * flat, z];
}

export const toDirection = (yaw: number, pitch: number): Vec3 => [
  Math.cos(yaw) * Math.cos(pitch),
  Math.sin(yaw) * Math.cos(pitch),
  Math.sin(pitch),
];

/** The color a scanned point gets, from how far away it was. */
export function getPaint({ distance, normal, surface }: Hit, direction: Vec3) {
  // Sides that face away get less light, which gives things their shape.
  const facing = Math.abs(dot(normal, direction));
  const shade = BRIGHTNESS[surface.kind] * (0.35 + 0.65 * facing);
  return scale(getSpectrumColor(distance), shade);
}
