import { Color, ConeGeometry, MathUtils, type Vector3 } from "three";

import { createRandom } from "../random";
import { blade, petal } from "./foliage";
import {
  bend,
  getNoise,
  join,
  mix,
  oval,
  paint,
  part,
  place,
  tube,
  type Triple,
} from "./shapes";

/** Animals face along +z. */
const eyes = (x: number, y: number, z: number, size: number) =>
  [-x, x].map((side) =>
    part(oval([size, size, size], 2), "#17130f", [side, y, z]),
  );

export function koi() {
  const skin = (point: Vector3) => {
    const patch = getNoise(point, 4.2);
    if (point.y < 0) return "#f7ede2";
    return patch > 0.05
      ? mix("#d9431c", "#f47a34", patch * 2)
      : mix("#efe1d2", "#fffaf2", 0.5 - patch);
  };
  const fin = (length: number, width: number, position: Triple, turn: Triple) =>
    petal(
      blade(length, width, 0.2, 0.4, 4),
      (point) => mix("#f4a072", "#fff1e4", point.y / length),
      position,
      turn,
    );
  const body = paint(
    bend(oval([0.105, 0.06, 0.36], 8), (point) => {
      const narrow = 1 - Math.max(0, -point.z) * 1.7;
      point.x *= narrow;
      point.y *= narrow;
    }),
    skin,
  );
  const fish = join(
    body,
    fin(0.17, 0.1, [0, 0.01, -0.3], [-1.45, 0.25, 0.3]),
    fin(0.17, 0.1, [0, 0.01, -0.3], [-1.45, -0.25, -0.3]),
    fin(0.11, 0.06, [0.08, 0, 0.12], [-1.4, 0, -1]),
    fin(0.11, 0.06, [-0.08, 0, 0.12], [-1.4, 0, 1]),
    fin(0.06, 0.14, [0, 0.03, 0.02], [-0.9, 0, 0]),
    eyes(0.062, 0.022, 0.28, 0.013),
  );
  // The whole tail swings, so this waits until its fins are attached.
  const positions = fish.getAttribute("position");
  const motion = fish.getAttribute("motion");
  for (let index = 0; index < positions.count; index += 1) {
    const back = Math.max(0, 0.12 - positions.getZ(index));
    motion.setZ(index, back ** 1.5 * 0.3);
  }
  return place(fish, [0, 0.012, 0]);
}

export function duck() {
  const wing = (side: number) =>
    part(
      oval([0.06, 0.1, 0.21], 5),
      (point) => mix("#3a5a86", "#c98a45", point.y * 5 + 0.4),
      [side * 0.12, 0.13, -0.05],
      [0.1, 0, side * -0.2],
    );
  return join(
    paint(
      bend(oval([0.17, 0.13, 0.31], 7), (point) => {
        point.y += Math.max(0, -point.z - 0.12) * 0.55 + 0.07;
      }),
      (point) =>
        point.z > 0.12
          ? mix("#5c2c58", "#8c4a7c", point.y * 4)
          : mix("#8a5a33", "#efe3cd", 0.8 - point.y * 3),
    ),
    wing(1),
    wing(-1),
    [-1, 1].map((side) =>
      petal(
        blade(0.17, 0.13, -0.3, 0.3),
        "#e0782b",
        [side * 0.07, 0.2, -0.1],
        [-0.35, 0, side * -0.15],
      ),
    ),
    paint(
      tube(
        [
          [0, 0.12, 0.2],
          [0, 0.24, 0.25],
          [0, 0.31, 0.27],
        ],
        0.075,
        0.06,
        10,
      ),
      "#d0702c",
    ),
    part(
      oval([0.076, 0.078, 0.095], 6),
      (point) =>
        point.y > 0.035
          ? mix("#1f5c4c", "#3b8f6c", 0.5)
          : point.y > -0.02
            ? "#fff6e6"
            : "#d97a35",
      [0, 0.34, 0.28],
    ),
    part(oval([0.035, 0.016, 0.055], 3), "#d2402c", [0, 0.325, 0.385]),
    eyes(0.066, 0.35, 0.315, 0.012),
  );
}

export function crane() {
  const white = (point: Vector3) =>
    mix("#ddd8d0", "#fffdf8", 0.6 + getNoise(point, 6) * 0.4);
  return join(
    paint(
      bend(oval([0.15, 0.16, 0.34], 7), (point) => {
        point.y += 0.82 - point.z * 0.25;
      }),
      white,
    ),
    [-1, 1].map((side) =>
      part(
        oval([0.05, 0.12, 0.3], 5),
        white,
        [side * 0.12, 0.86, -0.06],
        [-0.28, 0, side * -0.1],
      ),
    ),
    Array.from({ length: 9 }, (_, feather) =>
      petal(
        blade(0.3, 0.08, 0.5, 0.2),
        "#26262b",
        [(feather - 4) * 0.022, 0.92, -0.2],
        [-1.75, (feather - 4) * -0.09, 0],
      ),
    ),
    paint(
      tube(
        [
          [0, 0.84, 0.24],
          [0, 1, 0.4],
          [0, 1.2, 0.36],
          [0, 1.4, 0.34],
          [0, 1.47, 0.41],
        ],
        0.07,
        0.034,
        10,
      ),
      (point) =>
        point.y > 1 && point.z > 0.3 - (point.y - 1.1) * 0.02 && point.y < 1.36
          ? "#26262b"
          : white(point),
    ),
    part(
      oval([0.046, 0.046, 0.066], 5),
      (point) => (point.y > 0.02 ? "#c92d24" : white(point)),
      [0, 1.48, 0.42],
    ),
    part(
      new ConeGeometry(0.017, 0.21, 8),
      "#8d8a63",
      [0, 1.47, 0.56],
      [Math.PI / 2 + 0.1, 0, 0],
    ),
    eyes(0.041, 1.49, 0.445, 0.008),
    paint(
      tube(
        [
          [0.05, 0.74, 0],
          [0.055, 0.4, -0.04],
          [0.05, 0, 0.02],
        ],
        0.02,
        0.013,
        6,
      ),
      "#35332f",
    ),
    paint(
      tube(
        [
          [-0.05, 0.74, 0],
          [-0.06, 0.5, 0.1],
          [-0.05, 0.42, -0.08],
        ],
        0.02,
        0.012,
        6,
      ),
      "#35332f",
    ),
    [-0.5, 0, 0.5].map((turn) =>
      part(
        new ConeGeometry(0.011, 0.13, 5),
        "#35332f",
        [0.05 + Math.sin(turn) * 0.05, 0.01, 0.02 + Math.cos(turn) * 0.05],
        [Math.PI / 2, 0, -turn],
      ),
    ),
  );
}

export function turtle() {
  const skin = (point: Vector3) =>
    mix("#5d6b34", "#a7ad5e", 0.5 + getNoise(point, 14) * 0.5);
  const legs: [number, number, number][] = [
    [1, 0.17, 0.5],
    [-1, 0.17, -0.5],
    [1, -0.17, 2.4],
    [-1, -0.17, -2.4],
  ];
  return join(
    part(
      oval([0.24, 0.17, 0.28], 10),
      (point) => {
        const cells = Math.abs(
          Math.sin(point.x * 21) *
            Math.sin(point.z * 19 + Math.sign(point.x) * 0.6),
        );
        return mix("#2f3a20", "#8a8242", cells * 1.1 + point.y * 0.8 - 0.1);
      },
      [0, 0.09, 0],
    ),
    part(oval([0.26, 0.035, 0.3], 6), "#6f6a35", [0, 0.08, 0]),
    legs.map(([side, z, turn]) =>
      part(
        oval([0.055, 0.035, 0.1], 4),
        skin,
        [side * 0.21, 0.035, z],
        [0, turn, 0],
      ),
    ),
    paint(
      tube(
        [
          [0, 0.08, 0.22],
          [0, 0.11, 0.33],
          [0, 0.15, 0.37],
        ],
        0.05,
        0.045,
        8,
      ),
      skin,
    ),
    part(oval([0.056, 0.052, 0.075], 5), skin, [0, 0.165, 0.39]),
    part(
      new ConeGeometry(0.02, 0.09, 6),
      skin,
      [0, 0.05, -0.3],
      [-Math.PI / 2, 0, 0],
    ),
    eyes(0.047, 0.18, 0.415, 0.011),
  );
}

export function frog() {
  const skin = (point: Vector3, normal: Vector3) =>
    normal.y < -0.35
      ? "#e6e6b4"
      : mix("#3f8a33", "#97cf55", 0.55 + getNoise(point, 11) * 0.45);
  return join(
    paint(
      bend(oval([0.14, 0.095, 0.18], 7), (point) => {
        point.y += 0.1 + point.z * 0.35;
      }),
      skin,
    ),
    part(oval([0.12, 0.07, 0.1], 6), skin, [0, 0.175, 0.13]),
    [-1, 1].flatMap((side) => [
      part(oval([0.042, 0.042, 0.042], 4), skin, [side * 0.07, 0.232, 0.135]),
      part(oval([0.024, 0.026, 0.024], 3), "#1b1a10", [
        side * 0.088,
        0.24,
        0.152,
      ]),
      part(
        oval([0.055, 0.06, 0.12], 5),
        skin,
        [side * 0.145, 0.065, -0.07],
        [0, side * 0.5, 0],
      ),
      part(
        oval([0.04, 0.014, 0.085], 4),
        skin,
        [side * 0.19, 0.012, 0.03],
        [0, side * 0.4, 0],
      ),
      paint(
        tube(
          [
            [side * 0.09, 0.13, 0.12],
            [side * 0.13, 0.06, 0.16],
            [side * 0.12, 0.01, 0.19],
          ],
          0.03,
          0.018,
          7,
        ),
        "#5da53f",
      ),
    ]),
  );
}

export function butterfly() {
  const random = createRandom(90);
  const wing = (
    side: number,
    length: number,
    width: number,
    turn: number,
    z: number,
  ) =>
    part(
      bend(oval([width, 0.004, length], 5), (point) => {
        point.z += length * 0.75;
        point.x *= 0.55 + point.z / length / 2.4;
      }),
      (point) => {
        const out = point.z / (length * 1.75);
        return out > 0.82 || Math.abs(point.x) > width * 0.84
          ? "#1e2340"
          : mix("#2f6fd0", "#9fd8ff", 1 - out + random() * 0.1);
      },
      [0, 0, z],
      [0, side * turn, 0],
      { flap: 1 },
    );
  const wings = [-1, 1].flatMap((side) => [
    wing(side, 0.13, 0.085, 1.15, 0.02),
    wing(side, 0.095, 0.075, 2, -0.02),
  ]);
  return join(
    wings,
    paint(oval([0.012, 0.013, 0.085], 4), "#241d1a"),
    [-1, 1].map((side) =>
      paint(
        tube(
          [
            [0, 0.005, 0.07],
            [side * 0.02, 0.03, 0.11],
            [side * 0.045, 0.04, 0.14],
          ],
          0.003,
          0.002,
          4,
        ),
        "#241d1a",
      ),
    ),
  );
}

/** Curled up, asleep. */
export function cat() {
  const fur = (point: Vector3) => {
    const patch = getNoise(point, 3.4) + point.y * 0.4;
    const white = new Color("#f8efe2");
    const orange = MathUtils.smoothstep(patch, 0.3, 0.42);
    const black = MathUtils.smoothstep(-patch, 0.16, 0.28);
    return white
      .lerp(new Color("#d98540"), orange)
      .lerp(new Color("#443a37"), black);
  };
  const curl = Array.from({ length: 9 }, (_, step): Triple => {
    const angle = 3.6 - (step / 8) * 2.9;
    return [Math.cos(angle) * 0.33, 0.06, Math.sin(angle) * 0.3];
  });
  const body = bend(oval([0.31, 0.17, 0.27], 16), (point) => {
    const dent = Math.max(0, 0.16 - Math.hypot(point.x - 0.06, point.z - 0.04));
    point.y += 0.11 - dent * 0.45;
  });
  const head = join(
    paint(oval([0.13, 0.108, 0.115], 7), fur),
    [-1, 1].map((side) =>
      part(
        new ConeGeometry(0.052, 0.09, 5),
        side > 0 ? "#d98540" : "#443a37",
        [side * 0.077, 0.1, 0],
        [0, 0, side * -0.32],
      ),
    ),
    part(oval([0.05, 0.036, 0.03], 4), "#fffaf2", [0, -0.03, 0.1]),
    part(oval([0.014, 0.01, 0.01], 2), "#c9655c", [0, -0.008, 0.128]),
    [-1, 1].map((side) =>
      paint(
        tube(
          [
            [side * 0.032, 0.022, 0.108],
            [side * 0.053, 0.012, 0.106],
            [side * 0.074, 0.024, 0.093],
          ],
          0.005,
          0.005,
          4,
        ),
        "#3b2a22",
      ),
    ),
  );
  return join(
    paint(body, fur),
    place(head, [0.16, 0.17, 0.2], [0.25, 0.35, -0.16]),
    paint(tube(curl, 0.045, 0.034, 9), fur),
    part(
      oval([0.05, 0.034, 0.09], 4),
      "#fffaf2",
      [0.05, 0.035, 0.29],
      [0, 0.9, 0],
    ),
  );
}
