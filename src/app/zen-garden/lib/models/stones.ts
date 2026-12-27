import { between, createRandom } from "../random";
import { join, part, rock, stonePaint, type Triple } from "./shapes";

export const boulder = () =>
  join(
    part(rock(4, [0.92, 0.66, 0.74]), stonePaint({ moss: 0.32 }), [0, 0.22, 0]),
    part(
      rock(9, [0.42, 0.3, 0.36]),
      stonePaint({ moss: 0.25 }),
      [0.78, 0.06, 0.4],
    ),
  );

export const standing = () =>
  part(
    rock(12, [0.46, 1.12, 0.4], { cuts: 16 }),
    stonePaint({ dark: "#555a60", light: "#a3a7ac", moss: 0.2 }),
    [0, 0.72, 0],
    [0.04, 0, 0.09],
  );

export const resting = () =>
  part(
    rock(20, [1.02, 0.36, 0.62], { cuts: 11 }),
    stonePaint({ dark: "#54504c", light: "#aca296", moss: 0.12 }),
    [0, 0.12, 0],
  );

export function cairn() {
  const stones: [Triple, number][] = [
    [[0.4, 0.17, 0.34], 0.13],
    [[0.29, 0.13, 0.26], 0.41],
    [[0.2, 0.11, 0.19], 0.63],
    [[0.12, 0.085, 0.11], 0.81],
  ];
  return join(
    stones.map(([size, height], index) =>
      part(
        rock(30 + index, size, { cuts: 4, roughness: 0.5, detail: 8 }),
        stonePaint(
          index % 2
            ? { dark: "#77706a", light: "#c6bdb0" }
            : { dark: "#4b4f55", light: "#8f949a" },
        ),
        [index % 2 ? 0.025 : -0.015, height, 0.01 * index],
        [0.03 * index, index * 1.3, -0.04],
      ),
    ),
  );
}

export const step = () =>
  part(
    rock(44, [0.62, 0.13, 0.52], { cuts: 9, roughness: 0.7 }),
    stonePaint({ dark: "#5c5d5e", light: "#a9a69d", moss: 0.06 }),
    [0, 0.02, 0],
  );

export function pebbles() {
  const random = createRandom(52);
  const colors: [string, string][] = [
    ["#55585c", "#90949a"],
    ["#8b8178", "#d8cdbd"],
    ["#6a5b50", "#a8937f"],
  ];
  return join(
    Array.from({ length: 13 }, (_, index) => {
      const size = between(random, 0.05, 0.115);
      const angle = index * 2.4;
      const out = Math.sqrt(index / 13) * 0.42;
      const [dark, light] = colors[index % colors.length];
      return part(
        rock(60 + index, [size * 1.25, size * 0.72, size], {
          cuts: 3,
          roughness: 0.4,
          detail: 3,
        }),
        stonePaint({ dark, light }),
        [Math.cos(angle) * out, size * 0.35, Math.sin(angle) * out],
        [0, random() * 3, 0],
      );
    }),
  );
}
