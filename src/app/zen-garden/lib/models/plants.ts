import { CylinderGeometry, type Vector3 } from "three";

import { between, createRandom, pickFrom, type Random } from "../random";
import { blade, leaves, petal } from "./foliage";
import {
  ball,
  bend,
  getNoise,
  join,
  lathe,
  mix,
  oval,
  paint,
  part,
  place,
  type Triple,
  tube,
} from "./shapes";

const TURN = Math.PI * 2;

/** Sways more toward the top. */
const bySway = (amount: number) => (point: Vector3) => point.y * amount;

export function azalea() {
  const random = createRandom(31);
  const mounds: [Triple, Triple][] = [
    [
      [0, 0.18, 0],
      [0.5, 0.4, 0.46],
    ],
    [
      [0.42, 0.12, 0.16],
      [0.32, 0.28, 0.32],
    ],
    [
      [-0.38, 0.12, 0.2],
      [0.3, 0.26, 0.3],
    ],
  ];
  return join(
    mounds.map(([center, radius]) =>
      part(
        oval([radius[0] * 0.86, radius[1] * 0.86, radius[2] * 0.86], 5),
        "#27431f",
        center,
      ),
    ),
    mounds.map(([center, radius]) =>
      leaves({
        center,
        radius,
        count: Math.round(radius[0] * 1150),
        size: 0.055,
        shape: "oval",
        dark: "#26461f",
        light: "#7da04a",
        random,
        sway: 0.008,
        bottom: 0.2,
      }),
    ),
    mounds.map(([center, radius]) =>
      leaves({
        center,
        radius: [radius[0] * 1.05, radius[1] * 1.05, radius[2] * 1.05],
        count: Math.round(radius[0] * 150),
        size: 0.055,
        shape: "round",
        dark: "#d3447e",
        light: "#ff9fc0",
        random,
        sway: 0.008,
        bottom: 0,
      }),
    ),
  );
}

/** Blades of grass that grow from one spot. */
function tuft(
  count: number,
  length: [number, number],
  width: number,
  colors: [string, string],
  random: Random,
  spread = 0.1,
) {
  return Array.from({ length: count }, () => {
    const angle = random() * TURN;
    const out = Math.sqrt(random()) * spread;
    const size = between(random, ...length);
    return petal(
      blade(size, width, between(random, 0.1, 0.65)),
      (point) => mix(...colors, point.y / size + between(random, -0.1, 0.1)),
      [Math.sin(angle) * out, 0, Math.cos(angle) * out],
      [0, angle, 0],
      { sway: bySway(0.09) },
    );
  });
}

export function iris() {
  const random = createRandom(17);
  const flowers: Triple[] = [
    [0, 0.56, 0],
    [0.14, 0.44, 0.08],
    [-0.12, 0.48, 0.1],
  ];
  return join(
    tuft(16, [0.3, 0.5], 0.05, ["#2f5a2c", "#8eb35a"], random, 0.13),
    flowers.flatMap(([x, y, z], flower) => [
      paint(
        tube(
          [
            [x * 0.4, 0, z * 0.4],
            [x * 0.8, y / 2, z * 0.8],
            [x, y, z],
          ],
          0.012,
          0.01,
          5,
        ),
        "#5b8440",
        {
          sway: bySway(0.09),
        },
      ),
      ...[0, 1, 2].flatMap((side) => {
        const angle = (side / 3) * TURN + flower;
        const fall = petal(
          blade(0.17, 0.12, 0.9, 0.3),
          (point) =>
            mix("#ffd860", side % 2 ? "#5f46b8" : "#6d53c9", point.z * 22),
          [x, y, z],
          [1.05, angle, 0],
          { sway: y * 0.09 },
        );
        const standing = petal(
          blade(0.13, 0.075, 0.25, 0.2),
          "#9a86e6",
          [x, y, z],
          [0.15, angle + 1, 0],
          { sway: y * 0.09 },
        );
        return [fall, standing];
      }),
    ]),
  );
}

export function reeds() {
  const random = createRandom(23);
  return join(
    tuft(34, [0.45, 0.9], 0.028, ["#6f7a3a", "#cdbf78"], random, 0.12),
    Array.from({ length: 6 }, () => {
      const angle = random() * TURN;
      const height = between(random, 0.95, 1.3);
      const out = between(random, 0.12, 0.32);
      const end: Triple = [
        Math.sin(angle) * out,
        height,
        Math.cos(angle) * out,
      ];
      return [
        paint(
          tube(
            [[0, 0, 0], [end[0] * 0.3, height * 0.55, end[2] * 0.3], end],
            0.01,
            0.006,
            4,
          ),
          "#b5a566",
          {
            sway: bySway(0.09),
          },
        ),
        ...Array.from({ length: 16 }, (_, hair) =>
          petal(
            blade(between(random, 0.12, 0.2), 0.026, 0.8, 0.1, 3),
            mix("#d8c39a", "#fff6e2", random()),
            [end[0], end[1] - 0.05 + (hair / 16) * 0.14, end[2]],
            [between(random, 0.3, 0.9), angle + between(random, -0.8, 0.8), 0],
            { sway: height * 0.11 },
          ),
        ),
      ];
    }).flat(),
  );
}

export function moss() {
  const random = createRandom(41);
  const mounds: [number, number, number][] = [
    [0, 0, 0.34],
    [0.26, 0.1, 0.22],
    [-0.2, 0.2, 0.24],
    [-0.12, -0.22, 0.2],
    [0.2, -0.2, 0.17],
  ];
  return join(
    mounds.map(([x, z, size]) =>
      part(
        bend(ball(9), (point) => {
          point.multiplyScalar(
            1 + getNoise(point, 2.4) * 0.12 + getNoise(point, 9) * 0.05,
          );
          point.multiplyScalar(size);
          point.y *= 0.46;
        }),
        (point, normal) =>
          mix(
            "#354a1e",
            "#8ba145",
            normal.y * 0.55 + 0.15 + getNoise(point, 16) * 0.3,
          ),
        [x, 0, z],
      ),
    ),
    mounds.map(([x, z, size]) =>
      leaves({
        center: [x, 0, z],
        radius: [size, size * 0.47, size],
        count: Math.round(size * 900),
        size: 0.04,
        shape: "needles",
        dark: "#455f24",
        light: "#a5ba5a",
        random,
        sway: 0,
        bottom: 0,
      }),
    ),
  );
}

export function mushrooms() {
  const random = createRandom(6);
  const caps: [number, number, number][] = [
    [0, 0, 0.32],
    [0.17, 0.07, 0.22],
    [-0.13, 0.12, 0.18],
    [0.06, -0.16, 0.15],
  ];
  return join(
    caps
      .map(([x, z, height]) => {
        const wide = height * 0.45;
        const lean = between(random, -0.15, 0.15);
        return [
          part(
            lathe(
              [
                [0.04, -0.03],
                [0.032, height * 0.5],
                [0.026, height * 0.85],
              ],
              10,
            ),
            "#eadfc8",
            [x, 0, z],
            [lean, 0, lean],
          ),
          part(
            lathe(
              [
                [0.02, -0.005],
                [wide * 0.8, -0.012],
                [wide, 0],
                [wide * 0.86, wide * 0.4],
                [wide * 0.5, wide * 0.68],
                [0, wide * 0.78],
              ],
              18,
            ),
            (point, normal) =>
              normal.y < -0.2
                ? "#e9d9bd"
                : mix(
                    "#8d3b22",
                    "#d9824a",
                    point.y / wide + getNoise(point, 20) * 0.2,
                  ),
            [x + lean * -height, height * 0.82, z + lean * height],
            [lean, 0, lean],
          ),
        ];
      })
      .flat(),
  );
}

/** A round leaf with a slit, floating flat on the water. */
const pad = (size: number, random: Random) =>
  bend(
    new CylinderGeometry(
      size,
      size * 0.96,
      0.02,
      26,
      3,
      false,
      0.16,
      TURN - 0.32,
    ),
    (point) => {
      const out = Math.hypot(point.x, point.z) / size;
      point.y +=
        out ** 4 * 0.035 +
        Math.sin(Math.atan2(point.z, point.x) * 5 + random() * 0.05) *
          out *
          0.006;
    },
  );

export function lotus() {
  const random = createRandom(19);
  const pads: [number, number, number][] = [
    [0, 0, 0.3],
    [0.46, 0.16, 0.22],
    [-0.3, 0.38, 0.2],
    [-0.42, -0.14, 0.17],
  ];
  const petals = [
    { count: 10, lean: 1.05, length: 0.26 },
    { count: 8, lean: 0.7, length: 0.25 },
    { count: 6, lean: 0.35, length: 0.2 },
  ];
  return join(
    pads.map(([x, z, size]) =>
      place(
        paint(pad(size, random), (point) =>
          mix(
            "#2f6035",
            pickFrom(["#7fae5a", "#6d9f50"], random),
            (Math.hypot(point.x, point.z) / size) * 0.8,
          ),
        ),
        [x, 0.012, z],
        [0, random() * TURN, 0],
      ),
    ),
    petals.flatMap(({ count, lean, length }) =>
      Array.from({ length: count }, (_, index) =>
        petal(
          blade(length, 0.12, -0.35, 0.12),
          (point) => mix("#fff1ec", "#f49ab8", (point.y / length) ** 1.6),
          [0, 0.06, 0],
          [lean, (index / count) * TURN + lean, 0],
        ),
      ),
    ),
    part(oval([0.035, 0.03, 0.035], 3), "#f0c63f", [0, 0.1, 0]),
  );
}
