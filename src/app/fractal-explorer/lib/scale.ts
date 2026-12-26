// How wide the whole set would be on screen, compared with real things.
const METERS_PER_PIXEL = 0.0254 / 96;
const SET_PIXELS = 750;

/** Widths, heights, and distances in meters. */
const SIZES: [name: string, meters: number][] = [
  ["a dinner plate", 0.18],
  ["a doorway", 0.9],
  ["a bus", 12],
  ["a football field", 105],
  ["the Eiffel Tower is tall", 330],
  ["Mount Everest is tall", 8_849],
  ["a marathon", 42_195],
  ["the Grand Canyon", 446_000],
  ["the Moon", 3.47e6],
  ["Earth", 1.27e7],
  ["Jupiter", 1.4e8],
  ["the way to the Moon", 3.84e8],
  ["the Sun", 1.39e9],
  ["the way to the Sun", 1.5e11],
  ["the Solar System", 9e12],
  ["the way to the next star", 4e16],
  ["the Orion Nebula", 2.3e17],
  ["the Milky Way", 9.5e20],
  ["the way to Andromeda", 2.4e22],
  ["the observable universe", 8.8e26],
];

export function describeScale(zoom: number) {
  const meters = zoom * SET_PIXELS * METERS_PER_PIXEL;
  const thing = SIZES.findLast(([, size]) => size <= meters);
  return (thing ?? SIZES[0])[0];
}
