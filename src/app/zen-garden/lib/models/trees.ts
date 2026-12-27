import { type BufferGeometry } from "three";

import { between, createRandom } from "../random";
import { blade, leaves, petal } from "./foliage";
import {
  barkPaint,
  join,
  lathe,
  mix,
  oval,
  paint,
  part,
  type Triple,
  tube,
} from "./shapes";

const TURN = Math.PI * 2;

type Limb = { from: Triple; to: Triple; thickness: number };

/** Bends a limb upward a little on its way out. */
const limb = ({ from, to, thickness }: Limb) => {
  const middle: Triple = [
    from[0] + (to[0] - from[0]) * 0.55,
    from[1] + (to[1] - from[1]) * 0.3,
    from[2] + (to[2] - from[2]) * 0.55,
  ];
  return tube([from, middle, to], thickness, thickness * 0.4);
};

export function maple() {
  const random = createRandom(11);
  const bark = barkPaint("#4a3a33", "#83705f");
  const trunk: Triple[] = [
    [0, -0.1, 0],
    [0.07, 0.4, 0.02],
    [-0.04, 0.85, -0.04],
    [0.06, 1.3, 0],
  ];
  const pads: [Triple, number][] = [
    [[0.95, 1.42, 0.25], 0.62],
    [[-0.92, 1.5, 0.12], 0.66],
    [[0.2, 1.36, 0.92], 0.56],
    [[-0.25, 1.68, -0.8], 0.64],
    [[0.5, 1.95, -0.35], 0.62],
    [[-0.42, 2.06, 0.32], 0.6],
    [[0.1, 2.38, 0], 0.58],
  ];
  return join(
    paint(tube(trunk, 0.13, 0.07, 9), bark),
    pads.map(([[x, y, z]], index) =>
      paint(
        limb({
          from: trunk[index < 4 ? 2 : 3],
          to: [x * 0.85, y - 0.06, z * 0.85],
          thickness: 0.05,
        }),
        bark,
      ),
    ),
    pads.map(([center, size]) =>
      leaves({
        center,
        radius: [size, size * 0.36, size],
        count: 120,
        size: 0.105,
        shape: "maple",
        dark: "#7d1a12",
        light: "#f0632c",
        random,
      }),
    ),
  );
}

export function pine() {
  const random = createRandom(5);
  const bark = barkPaint("#3f3028", "#8a6d55");
  const trunk: Triple[] = [
    [0, -0.1, 0],
    [0.24, 0.35, 0.05],
    [0.12, 0.85, 0.1],
    [-0.22, 1.25, 0],
    [-0.08, 1.75, -0.05],
  ];
  const pads: [Triple, number][] = [
    [[0.95, 0.92, 0.2], 0.56],
    [[-0.85, 1.22, 0.3], 0.52],
    [[0.35, 1.32, -0.75], 0.5],
    [[0.62, 1.62, 0.16], 0.46],
    [[-0.68, 1.75, -0.28], 0.44],
    [[-0.05, 2.02, 0], 0.5],
  ];
  return join(
    paint(tube(trunk, 0.15, 0.06, 9), bark),
    pads.map(([[x, y, z]], index) =>
      paint(
        limb({
          from: trunk[Math.min(2 + (index >> 1), 4)],
          to: [x * 0.9, y - 0.04, z * 0.9],
          thickness: 0.05,
        }),
        bark,
      ),
    ),
    pads.map(([center, size]) =>
      part(
        oval([size * 0.86, size * 0.2, size * 0.86], 4),
        "#1f3d22",
        center,
        [0, 0, 0],
        {
          sway: 0.015,
        },
      ),
    ),
    pads.map(([center, size]) =>
      leaves({
        center,
        radius: [size, size * 0.34, size],
        count: 400,
        size: 0.075,
        shape: "needles",
        dark: "#16331f",
        light: "#6d9a4a",
        random,
        sway: 0.015,
        bottom: 0.25,
      }),
    ),
  );
}

export function cherry() {
  const random = createRandom(8);
  const bark = barkPaint("#3a2b2b", "#77605a");
  const trunk: Triple[] = [
    [0, -0.1, 0],
    [-0.08, 0.45, 0.04],
    [0.08, 0.95, 0],
    [0, 1.3, 0],
  ];
  const puffs: [Triple, number][] = [
    [[0.86, 1.52, 0.3], 0.56],
    [[-0.84, 1.62, 0.34], 0.58],
    [[0.02, 1.5, 0.86], 0.5],
    [[-0.32, 1.74, -0.76], 0.56],
    [[0.62, 1.96, -0.42], 0.54],
    [[-0.44, 2.14, 0.02], 0.54],
    [[0.24, 2.26, 0.22], 0.5],
  ];
  return join(
    paint(tube(trunk, 0.14, 0.08, 9), bark),
    puffs.map(([[x, y, z]], index) =>
      paint(
        limb({
          from: trunk[index < 4 ? 2 : 3],
          to: [x * 0.8, y - 0.1, z * 0.8],
          thickness: 0.055,
        }),
        bark,
      ),
    ),
    puffs.map(([center, size]) =>
      leaves({
        center,
        radius: [size, size * 0.62, size],
        count: 230,
        size: 0.07,
        shape: "round",
        dark: "#d46f92",
        light: "#ffe3e8",
        random,
        sway: 0.04,
      }),
    ),
  );
}

export function willow() {
  const random = createRandom(14);
  const bark = barkPaint("#4b4034", "#8c7b62");
  const trunk: Triple[] = [
    [0, -0.1, 0],
    [0.1, 0.6, 0],
    [-0.02, 1.2, 0.05],
    [0.05, 1.75, 0],
  ];
  const strands: BufferGeometry[] = [];
  for (let strand = 0; strand < 64; strand += 1) {
    const angle = (strand / 64) * TURN * 5 + random() * 0.4;
    const reach = between(random, 0.35, 1.12);
    const top = 2.25 - reach ** 2 * 0.45 + random() * 0.12;
    const fall = between(random, 0.9, 1.5) * (0.55 + reach * 0.45);
    for (let leaf = 0; leaf < 13; leaf += 1) {
      const along = leaf / 12;
      const height = top - along * fall;
      const spread = reach + Math.sqrt(along) * 0.16;
      strands.push(
        petal(
          blade(0.17, 0.05, 0.3, 0.05, 2),
          mix("#4f7030", "#c3d47a", 0.75 - along * 0.35 + random() * 0.3),
          [Math.cos(angle) * spread, height, Math.sin(angle) * spread],
          [
            Math.PI + between(random, -0.5, 0.5),
            -angle,
            between(random, -0.7, 0.7),
          ],
          { sway: 0.02 + along * 0.13 },
        ),
      );
    }
  }
  return join(
    paint(tube(trunk, 0.16, 0.09, 9), bark),
    [0, 1, 2, 3, 4].map((index) => {
      const angle = (index / 5) * TURN;
      return paint(
        limb({
          from: trunk[3],
          to: [Math.cos(angle) * 0.7, 2.12, Math.sin(angle) * 0.7],
          thickness: 0.06,
        }),
        bark,
      );
    }),
    leaves({
      center: [0, 2.08, 0],
      radius: [1, 0.26, 1],
      count: 330,
      size: 0.09,
      shape: "oval",
      dark: "#55752f",
      light: "#c9d982",
      random,
      bottom: 0.3,
    }),
    strands,
  );
}

export function bamboo() {
  const random = createRandom(2);
  const parts: BufferGeometry[] = [];
  const stems: [number, number, number][] = [
    [0, 0, 2.9],
    [0.26, 0.12, 2.5],
    [-0.22, 0.2, 2.65],
    [0.08, -0.27, 2.3],
    [-0.28, -0.16, 1.9],
    [0.36, -0.2, 1.6],
  ];
  for (const [x, z, height] of stems) {
    const lean = between(random, -0.09, 0.09);
    const knots = Math.round(height / 0.34);
    for (let knot = 0; knot < knots; knot += 1) {
      const y = (knot / knots) * height;
      const shade = random();
      parts.push(
        part(
          lathe(
            [
              [0.036, 0],
              [0.032, 0.03],
              [0.031, height / knots - 0.03],
              [0.037, height / knots],
            ],
            8,
          ),
          (point) =>
            mix(
              "#5f7d33",
              "#a9bf62",
              shade * 0.4 + 0.3 + (point.y < 0.03 ? 0.6 : 0),
            ),
          [x + lean * y, y, z + lean * y * 0.6],
          [0, 0, 0],
          { sway: y * 0.02 },
        ),
      );
      if (knot < knots * 0.4) continue;
      const angle = random() * TURN;
      for (let leaf = 0; leaf < 9; leaf += 1) {
        const out = 0.08 + random() * 0.3;
        const around = angle + between(random, -0.6, 0.6);
        parts.push(
          petal(
            blade(between(random, 0.24, 0.38), 0.075, 0.55, 0, 3),
            mix("#3f6a2a", "#a5c45a", random()),
            [
              x + lean * y + Math.sin(around) * out,
              y + 0.12 + out * 0.3 + random() * 0.12,
              z + lean * y * 0.6 + Math.cos(around) * out,
            ],
            [between(random, 1.1, 2), around + between(random, -0.8, 0.8), 0],
            { sway: 0.05 + y * 0.025 },
          ),
        );
      }
    }
  }
  return join(parts);
}
