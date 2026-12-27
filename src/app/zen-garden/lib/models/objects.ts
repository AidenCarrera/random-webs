import {
  BoxGeometry,
  CylinderGeometry,
  TorusGeometry,
  type BufferGeometry,
  type Vector3,
} from "three";

import { between, createRandom } from "../random";
import {
  barkPaint,
  bend,
  getNoise,
  join,
  lathe,
  mix,
  oval,
  paint,
  part,
  place,
  rock,
  stonePaint,
  tube,
  type Triple,
} from "./shapes";

const TURN = Math.PI * 2;
const PAPER = "#ffd9a0";
const RED = (point: Vector3) =>
  mix("#a12e1c", "#dc5a38", 0.5 + getNoise(point, 3) * 0.35);
const wood = barkPaint("#59402c", "#a37c55");
const paleWood = barkPaint("#94724c", "#d3b283");

const box = (size: Triple, detail = 1) =>
  new BoxGeometry(...size, detail, detail, detail);

/** Something with this many flat sides, wider at one end. */
const prism = (top: number, bottom: number, height: number, sides: number) =>
  new CylinderGeometry(top, bottom, height, sides, 1)
    .rotateY(Math.PI / sides)
    .toNonIndexed();

/** A roof with corners that curl up. */
const roof = (width: number, height: number, curl: number) =>
  bend(new BoxGeometry(2, 1, 2, 16, 4, 16), (point) => {
    const up = point.y + 0.5;
    const narrow = 1 - up * 0.86;
    const corner = Math.min(Math.abs(point.x), Math.abs(point.z));
    const edge = Math.max(Math.abs(point.x), Math.abs(point.z));
    point.x *= narrow * width * (1 + (1 - up) * corner * 0.05);
    point.z *= narrow * width * (1 + (1 - up) * corner * 0.05);
    point.y = up ** 1.25 * height + (1 - up) * edge ** 2 * corner ** 2 * curl;
  });

export function lantern() {
  const stone = stonePaint({ dark: "#5b5d5b", light: "#a8a69b", moss: 0.1 });
  return join(
    part(prism(0.24, 0.32, 0.14, 6), stone, [0, 0.05, 0]),
    paint(
      lathe(
        [
          [0.2, 0.12],
          [0.13, 0.17],
          [0.115, 0.4],
          [0.14, 0.42],
          [0.14, 0.46],
          [0.115, 0.48],
          [0.13, 0.68],
          [0.2, 0.73],
        ],
        18,
      ),
      stone,
    ),
    part(prism(0.3, 0.2, 0.1, 6), stone, [0, 0.78, 0]),
    part(prism(0.155, 0.155, 0.26, 6), PAPER, [0, 0.96, 0], [0, 0, 0], {
      glow: 1,
    }),
    Array.from({ length: 6 }, (_, side) => {
      const angle = ((side + 0.5) / 6) * TURN + Math.PI / 6;
      return part(
        box([0.055, 0.28, 0.055]),
        stone,
        [Math.sin(angle) * 0.17, 0.96, Math.cos(angle) * 0.17],
        [0, angle, 0],
      );
    }),
    paint(
      bend(
        lathe(
          [
            [0.02, 1.1],
            [0.3, 1.09],
            [0.41, 1.1],
            [0.4, 1.14],
            [0.25, 1.24],
            [0.1, 1.34],
            [0.06, 1.36],
          ],
          36,
        ),
        (point) => {
          const angle = Math.atan2(point.z, point.x);
          const out = Math.hypot(point.x, point.z);
          const corner = Math.abs(Math.cos(angle * 3)) ** 3;
          point.y += corner * out ** 3 * 0.7;
        },
      ),
      stonePaint({ dark: "#555855", light: "#a3a196", moss: 0.16 }),
    ),
    paint(
      lathe(
        [
          [0.06, 1.34],
          [0.09, 1.38],
          [0.085, 1.44],
          [0.03, 1.5],
          [0, 1.54],
        ],
        14,
      ),
      stone,
    ),
  );
}

export function andon() {
  const posts = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];
  return join(
    part(box([0.24, 0.42, 0.24], 2), PAPER, [0, 0.33, 0], [0, 0, 0], {
      glow: 1,
    }),
    posts.map(([x, z]) =>
      part(box([0.026, 0.62, 0.026]), "#33241c", [x * 0.135, 0.31, z * 0.135]),
    ),
    [0.1, 0.33, 0.56].flatMap((height) =>
      [0, 1, 2, 3].map((side) =>
        part(
          box([0.27, 0.018, 0.018]),
          "#3d2b21",
          [
            Math.sin((side / 4) * TURN) * 0.135,
            height,
            Math.cos((side / 4) * TURN) * 0.135,
          ],
          [0, (side / 4) * TURN, 0],
        ),
      ),
    ),
    part(box([0.36, 0.03, 0.36]), "#33241c", [0, 0.63, 0]),
    paint(
      tube(
        [
          [-0.1, 0.64, 0],
          [0, 0.78, 0],
          [0.1, 0.64, 0],
        ],
        0.012,
        0.012,
        6,
      ),
      "#33241c",
    ),
  );
}

export function torii() {
  const beam = (width: number, size: number, lift: number) =>
    bend(box([width, size, size * 0.95], 14), (point) => {
      point.y += (Math.abs(point.x) / (width / 2)) ** 2.4 * lift;
      point.x *= 1 + (point.y / size) * 0.03;
    });
  return join(
    [-1, 1].flatMap((side) => [
      part(
        new CylinderGeometry(0.075, 0.092, 2.1, 16, 4),
        RED,
        [side * 0.72, 1.02, 0],
        [0, 0, side * 0.035],
      ),
      part(
        lathe(
          [
            [0.15, 0],
            [0.15, 0.09],
            [0.11, 0.15],
            [0.09, 0.15],
          ],
          16,
        ),
        "#2b2726",
        [side * 0.755, -0.02, 0],
      ),
    ]),
    part(box([1.78, 0.11, 0.09]), RED, [0, 1.62, 0]),
    part(box([0.1, 0.32, 0.06]), RED, [0, 1.82, 0]),
    part(beam(2.15, 0.13, 0.1), RED, [0, 2.03, 0]),
    part(beam(2.36, 0.1, 0.12), "#2f2928", [0, 2.14, 0]),
  );
}

export function bridge() {
  const rise = (x: number) => 0.5 * (1 - (x / 1.5) ** 2);
  const arch = (height: number, z: number, thickness: number) => {
    const points = [-1.5, -0.75, 0, 0.75, 1.5].map((x): Triple => [
      x,
      rise(x) + height,
      z,
    ]);
    return paint(tube(points, thickness, thickness, 7), RED);
  };
  return join(
    Array.from({ length: 23 }, (_, plank) => {
      const x = -1.45 + (plank / 22) * 2.9;
      return part(
        box([0.118, 0.04, 0.82]),
        mix("#7c5a3d", "#ae8660", (plank * 0.37) % 1),
        [x, rise(x) + 0.03, 0],
        [0, 0, Math.atan(-x * 0.444)],
      );
    }),
    [-0.42, 0.42].flatMap((z) => [
      arch(-0.03, z, 0.055),
      arch(0.4, z, 0.034),
      arch(0.22, z, 0.018),
      ...[-1.42, -0.71, 0, 0.71, 1.42].flatMap((x) => [
        part(new CylinderGeometry(0.036, 0.036, 0.56, 10), RED, [
          x,
          rise(x) + 0.2,
          z,
        ]),
        part(oval([0.05, 0.055, 0.05], 3), "#b98c3d", [x, rise(x) + 0.52, z]),
      ]),
    ]),
  );
}

export function pagoda() {
  const stone = stonePaint({ dark: "#5a5b5c", light: "#a7a49b" });
  const parts: BufferGeometry[] = [
    part(box([0.86, 0.12, 0.86]), stone, [0, 0.04, 0]),
  ];
  let height = 0.1;
  for (const width of [0.6, 0.5, 0.41, 0.33]) {
    const wall = width * 0.46;
    parts.push(
      part(box([width * 0.86, wall, width * 0.86]), "#f2e6cf", [
        0,
        height + wall / 2,
        0,
      ]),
      ...[0, 1, 2, 3].flatMap((side) => {
        const angle = (side / 4) * TURN;
        const [x, z] = [Math.sin(angle), Math.cos(angle)];
        return [
          part(
            box([width * 0.3, wall * 0.62, 0.012]),
            PAPER,
            [x * width * 0.435, height + wall * 0.45, z * width * 0.435],
            [0, angle, 0],
            { glow: 0.8 },
          ),
          part(new CylinderGeometry(0.02, 0.02, wall, 8), RED, [
            (x + z) * width * 0.43,
            height + wall / 2,
            (z - x) * width * 0.43,
          ]),
        ];
      }),
      part(
        roof(width * 0.86, width * 0.34, width * 0.16),
        (point, normal) =>
          normal.y < -0.3
            ? "#7d2f20"
            : mix(
                "#35424a",
                "#6b7f86",
                0.4 +
                  getNoise(point, 5) * 0.3 +
                  Math.sin(point.x * 90) * Math.sin(point.z * 90) * 0.15,
              ),
        [0, height + wall - 0.01, 0],
      ),
    );
    height += wall + width * 0.2;
  }
  parts.push(
    part(
      lathe(
        [
          [0.03, 0],
          [0.018, 0.1],
          [0.05, 0.12],
          [0.012, 0.16],
          [0.04, 0.2],
          [0.01, 0.24],
          [0.03, 0.28],
          [0, 0.42],
        ],
        12,
      ),
      "#c39a45",
      [0, height, 0],
    ),
  );
  return join(parts);
}

export function fountain() {
  const random = createRandom(77);
  return join(
    [-0.13, 0.13].map((z) =>
      part(
        lathe(
          [
            [0.045, -0.05],
            [0.042, 0.35],
            [0.046, 0.36],
            [0.042, 0.37],
            [0.042, 0.74],
            [0, 0.745],
          ],
          12,
        ),
        wood,
        [-0.32, 0, z],
      ),
    ),
    part(
      new CylinderGeometry(0.02, 0.02, 0.34, 8),
      wood,
      [-0.32, 0.52, 0],
      [Math.PI / 2, 0, 0],
    ),
    paint(
      tube(
        [
          [-0.98, 0.02, 0],
          [-0.98, 0.6, 0],
          [-0.98, 0.98, 0],
        ],
        0.05,
        0.05,
        10,
      ),
      paleWood,
    ),
    paint(
      tube(
        [
          [-1.02, 0.93, 0],
          [-0.8, 0.9, 0],
          [-0.52, 0.82, 0],
        ],
        0.036,
        0.032,
        10,
      ),
      paleWood,
    ),
    part(
      bend(
        lathe(
          [
            [0.02, 0.3],
            [0.2, 0.3],
            [0.27, 0.36],
            [0.33, 0.35],
            [0.38, 0.2],
            [0.36, 0],
            [0.3, -0.05],
          ],
          30,
        ),
        (point) => {
          point.multiplyScalar(1 + getNoise(point, 2.5) * 0.08);
        },
      ),
      stonePaint({ dark: "#52554f", light: "#9a998d", moss: 0.18 }),
      [0.42, 0, 0],
    ),
    part(
      new CylinderGeometry(0.25, 0.25, 0.01, 26),
      "#24504c",
      [0.42, 0.335, 0],
    ),
    Array.from({ length: 9 }, (_, index) => {
      const angle = (index / 9) * TURN;
      const size = between(random, 0.07, 0.14);
      return part(
        rock(80 + index, [size * 1.2, size * 0.7, size], {
          cuts: 5,
          detail: 4,
        }),
        stonePaint({ moss: 0.15 }),
        [-0.1 + Math.cos(angle) * 0.72, 0.03, Math.sin(angle) * 0.4],
      );
    }),
  );
}

export const pipe = () =>
  part(
    lathe(
      [
        [0, -0.44],
        [0.06, -0.44],
        [0.062, -0.1],
        [0.068, -0.09],
        [0.062, -0.08],
        [0.06, 0.3],
        [0.045, 0.38],
        [0.03, 0.3],
      ],
      14,
    ),
    paleWood,
    [0, 0, 0],
    [0, 0, -Math.PI / 2],
  );

export function bell() {
  return join(
    [-1, 1].flatMap((side) => [
      part(box([0.09, 1.32, 0.09]), wood, [side * 0.52, 0.64, 0]),
      part(box([0.12, 0.08, 0.5]), wood, [side * 0.52, 0.03, 0]),
    ]),
    part(box([1.3, 0.09, 0.11]), wood, [0, 1.2, 0]),
    place(
      paint(roof(0.78, 0.3, 0.1), barkPaint("#37302b", "#75675a")),
      [0, 1.27, 0],
      [0, 0, 0],
      [1, 1, 0.5],
    ),
    part(new TorusGeometry(0.05, 0.014, 6, 16), "#6a5424", [0, 1.12, 0]),
    paint(
      lathe(
        [
          [0, 0.42],
          [0.2, 0.42],
          [0.255, 0.4],
          [0.25, 0.45],
          [0.225, 0.52],
          [0.23, 0.55],
          [0.21, 0.57],
          [0.2, 0.78],
          [0.21, 0.8],
          [0.195, 0.83],
          [0.17, 0.98],
          [0.1, 1.06],
          [0, 1.08],
        ],
        28,
      ),
      (point) => mix("#33473a", "#b48f45", 0.55 + getNoise(point, 5) * 0.45),
    ),
  );
}

/** A teapot and two cups on a tray. */
export function tea() {
  const glaze = (point: Vector3) =>
    mix("#23434d", "#5f9797", 0.45 + getNoise(point, 8) * 0.35);
  const cups: [number, number][] = [
    [0.3, 0.16],
    [0.36, -0.12],
  ];
  return join(
    part(box([1.12, 0.05, 0.66]), wood, [0, 0.1, 0]),
    [-0.32, 0.32].map((z) =>
      part(box([1.16, 0.06, 0.035]), "#4a3325", [0, 0.135, z]),
    ),
    [-0.57, 0.57].map((x) =>
      part(box([0.035, 0.06, 0.66]), "#4a3325", [x, 0.135, 0]),
    ),
    [-0.42, 0.42].map((x) =>
      part(box([0.08, 0.1, 0.58]), "#4a3325", [x, 0.04, 0]),
    ),
    part(
      lathe(
        [
          [0, 0],
          [0.12, 0],
          [0.19, 0.07],
          [0.2, 0.14],
          [0.15, 0.21],
          [0.09, 0.235],
          [0.09, 0.245],
          [0.04, 0.265],
          [0.025, 0.28],
          [0.035, 0.3],
          [0, 0.315],
        ],
        26,
      ),
      glaze,
      [-0.2, 0.13, 0],
    ),
    paint(
      tube(
        [
          [-0.04, 0.22, 0],
          [0.06, 0.26, 0],
          [0.1, 0.34, 0],
        ],
        0.035,
        0.018,
        8,
      ),
      glaze,
    ),
    paint(
      tube(
        [
          [-0.36, 0.3, 0],
          [-0.32, 0.5, 0],
          [-0.08, 0.5, 0],
          [-0.04, 0.3, 0],
        ],
        0.014,
        0.014,
        7,
      ),
      "#6b4a2e",
    ),
    cups.map(([x, z]) =>
      part(
        lathe(
          [
            [0, 0.02],
            [0.05, 0],
            [0.08, 0.04],
            [0.088, 0.11],
            [0.08, 0.112],
            [0.074, 0.085],
            [0, 0.085],
          ],
          20,
        ),
        (point) =>
          Math.hypot(point.x, point.z) < 0.076 && point.y > 0.08
            ? "#7d9b3e"
            : glaze(point),
        [x, 0.13, z],
      ),
    ),
  );
}
