import { ball, block, bone, place, type Solid, type Vec3 } from "./solids";

/** Joins points with bones, which can get thinner along the way. */
function chain(points: Vec3[], startRadius: number, endRadius = startRadius) {
  return points.slice(1).map((point, index) => {
    const share = index / Math.max(1, points.length - 2);
    const radius = startRadius + (endRadius - startRadius) * share;
    return bone(points[index], point, radius);
  });
}

/** The same points on the other side of the body. */
const mirror = (points: Vec3[]): Vec3[] =>
  points.map(([x, y, z]) => [x, -y, z]);

const between = (a: number, b: number, share: number) => a + (b - a) * share;

/** Walks along a line of points and returns evenly spaced ones. */
function spread(points: Vec3[], count: number): Vec3[] {
  return Array.from({ length: count }, (_, index) => {
    const place = (index / (count - 1)) * (points.length - 1);
    const start = Math.min(points.length - 2, Math.floor(place));
    const share = place - start;
    const [from, to] = [points[start], points[start + 1]];
    return [0, 1, 2].map((i) => between(from[i], to[i], share)) as Vec3;
  });
}

/** Faces east, with its hips over the origin. */
export function tyrannosaurus(): Solid[] {
  const tail: Vec3[] = [
    [-5.4, 0, 2.5],
    [-4.2, 0, 2.35],
    [-2.8, 0, 2.5],
    [-1.4, 0, 2.85],
    [0, 0, 3.1],
  ];
  const back: Vec3[] = [
    [0, 0, 3.1],
    [0.9, 0, 3.25],
    [1.8, 0, 3.45],
    [2.5, 0, 3.85],
    [2.9, 0, 4.35],
    [3.3, 0, 4.7],
  ];
  const tailBones = spread(tail, 22).flatMap(([x, y, z], index): Solid[] => {
    const size = between(0.045, 0.15, index / 21);
    return [
      ball([x, y, z], size),
      bone([x, y, z], [x - 0.1, y, z + size * 2.4], size * 0.35),
    ];
  });
  const backBones = spread(back, 17).flatMap(([x, y, z]): Solid[] => [
    ball([x, y, z], 0.15),
    bone([x, y, z], [x - 0.08, y, z + 0.34], 0.05),
  ]);
  const ribs = Array.from({ length: 10 }, (_, index) => {
    const x = between(0.55, 2.35, index / 9);
    const top = between(3.2, 3.7, index / 9);
    const bulge = 0.42 + 0.26 * Math.sin((index / 9) * Math.PI);
    const rib: Vec3[] = [
      [x, 0.05, top],
      [x + 0.05, bulge, top - 0.35],
      [x + 0.16, bulge * 1.05, top - 0.85],
      [x + 0.34, bulge * 0.45, top - 1.3],
    ];
    return [...chain(rib, 0.045, 0.03), ...chain(mirror(rib), 0.045, 0.03)];
  }).flat();

  const leg = (side: number, stride: number): Solid[] => {
    const y = side * 0.42;
    const ankle: Vec3 = [stride - 0.35, y * 1.15, 0.85];
    const foot: Vec3 = [stride, y * 1.15, 0.12];
    return [
      ...chain(
        [[0.05, y * 0.8, 3], [stride + 0.45, y * 1.15, 1.95], ankle],
        0.13,
        0.09,
      ),
      bone(ankle, foot, 0.08),
      ...[-0.45, 0, 0.45].map((spreadAngle) =>
        bone(foot, [foot[0] + 0.5, foot[1] + spreadAngle * 0.5, 0.06], 0.055),
      ),
      bone(foot, [foot[0] - 0.25, foot[1], 0.06], 0.045),
    ];
  };
  const arm: Vec3[] = [
    [2.35, 0.36, 3.05],
    [2.5, 0.42, 2.65],
    [2.85, 0.4, 2.75],
    [3, 0.4, 2.6],
  ];
  const jaw: Vec3[] = [
    [3.45, 0.24, 4.42],
    [4.1, 0.2, 4.1],
    [4.85, 0.07, 4.02],
  ];
  const snout: Vec3[] = [
    [3.35, 0.25, 4.75],
    [3.95, 0.23, 4.78],
    [4.95, 0.08, 4.52],
  ];
  const brow: Vec3[] = [
    [3.3, 0.2, 5.05],
    [3.8, 0.2, 5.1],
    [4.9, 0.05, 4.72],
  ];
  const teeth = spread(snout, 9)
    .slice(2)
    .flatMap(([x, y, z]): Solid[] =>
      [y, -y].map((side) =>
        bone([x, side, z - 0.08], [x + 0.02, side, z - 0.24], 0.022),
      ),
    );
  const head = [jaw, snout, brow].flatMap((line) => [
    ...chain(line, 0.07, 0.06),
    ...chain(mirror(line), 0.07, 0.06),
  ]);

  return [
    ...tailBones,
    ...backBones,
    ...ribs,
    ...leg(1, 0.75),
    ...leg(-1, -0.25),
    ...chain(arm, 0.045, 0.03),
    ...chain(mirror(arm), 0.045, 0.03),
    ...head,
    ...teeth,
    bone([3.35, -0.2, 4.72], [3.35, 0.2, 4.72], 0.16),
    bone([-0.35, 0.3, 2.95], [0.6, 0.3, 2.7], 0.09),
    bone([-0.35, -0.3, 2.95], [0.6, -0.3, 2.7], 0.09),
    // The stand it's mounted on.
    bone([0, 0, 0], [0, 0, 3], 0.035),
    bone([2.2, 0, 0], [2.2, 0, 3.6], 0.035),
  ];
}

/** Hangs from the ceiling with its wings spread. */
export function pterosaur(): Solid[] {
  const wing: Vec3[] = [
    [0.1, 0.12, 0],
    [0.45, 0.75, 0.25],
    [0.15, 1.45, 0.2],
    [-0.75, 3, -0.05],
  ];
  const membrane = Array.from({ length: 7 }, (_, index) => {
    const share = (index + 1) / 7;
    const tip = spread(wing, 9)[index + 1];
    return [1, -1].map((side) =>
      bone(
        [tip[0], tip[1] * side, tip[2]],
        [-0.7 + share * 0.1, tip[1] * side * 0.45, -0.05],
        0.015,
      ),
    );
  }).flat();
  return [
    ...chain(wing, 0.045, 0.02),
    ...chain(mirror(wing), 0.045, 0.02),
    ...membrane,
    ...chain(
      [
        [-0.7, 0, -0.05],
        [0, 0, 0],
        [0.45, 0, 0.12],
      ],
      0.09,
    ),
    // A long beak in front, and a crest behind.
    bone([0.5, 0, 0.15], [1.5, 0, 0], 0.045),
    bone([0.5, 0, 0.2], [-0.05, 0, 0.5], 0.035),
    bone([0, 0, 0], [0, 0, 2.6], 0.008),
  ];
}

type Pose = {
  leftArm?: Vec3[];
  rightArm?: Vec3[];
  leftLeg?: Vec3[];
  rightLeg?: Vec3[];
  /** How far the chest is ahead of the hips. */
  lean?: number;
};

/** A person made of stone, 1.8 m tall and facing east. */
function person({
  leftArm = [
    [0, -0.2, 1.42],
    [0.02, -0.27, 1.1],
    [0.12, -0.24, 0.84],
  ],
  rightArm = [
    [0, 0.2, 1.42],
    [0.02, 0.27, 1.1],
    [0.12, 0.24, 0.84],
  ],
  leftLeg = [
    [0, -0.1, 0.92],
    [0.04, -0.11, 0.48],
    [0, -0.12, 0.06],
  ],
  rightLeg = [
    [0, 0.1, 0.92],
    [0.04, 0.11, 0.48],
    [0, 0.12, 0.06],
  ],
  lean = 0,
}: Pose = {}): Solid[] {
  const shift = (points: Vec3[]): Vec3[] =>
    points.map(([x, y, z]) => [x + lean * Math.max(0, z - 0.9), y, z]);
  const [chest, neck, head] = shift([
    [0, 0, 1.33],
    [0.01, 0, 1.5],
    [0.03, 0, 1.67],
  ]);
  return [
    ...chain(leftLeg, 0.09, 0.065),
    ...chain(rightLeg, 0.09, 0.065),
    ...[leftLeg, rightLeg].map((leg) => {
      const [x, y, z] = leg.at(-1)!;
      return bone([x - 0.04, y, z - 0.01], [x + 0.17, y, z - 0.01], 0.05);
    }),
    bone([0, -0.05, 0.95], [0, 0.05, 0.95], 0.14),
    bone([0, 0, 1], chest, 0.14),
    bone([chest[0], -0.12, chest[2]], [chest[0], 0.12, chest[2]], 0.13),
    bone(neck, head, 0.055),
    ball(head, 0.115),
    ...chain(shift(leftArm), 0.055, 0.045),
    ...chain(shift(rightArm), 0.055, 0.045),
  ];
}

const DISCUS_THROWER: Pose = {
  lean: 0.55,
  rightArm: [
    [-0.05, 0.2, 1.4],
    [-0.42, 0.38, 1.38],
    [-0.8, 0.34, 1.62],
  ],
  leftArm: [
    [0.05, -0.18, 1.38],
    [0.2, -0.18, 1.05],
    [0.3, 0.1, 0.75],
  ],
  rightLeg: [
    [0, 0.1, 0.9],
    [0.32, 0.14, 0.56],
    [0.05, 0.14, 0.06],
  ],
  leftLeg: [
    [0, -0.1, 0.9],
    [0.18, -0.14, 0.5],
    [-0.35, -0.2, 0.16],
  ],
};
const ORB_BEARER: Pose = {
  rightArm: [
    [0, 0.2, 1.42],
    [0.18, 0.28, 1.14],
    [0.45, 0.1, 1.24],
  ],
  leftArm: [
    [0, -0.2, 1.42],
    [0.18, -0.28, 1.14],
    [0.45, -0.1, 1.24],
  ],
};
const THINKER: Pose = {
  lean: 0.5,
  rightArm: [
    [0, 0.18, 1.4],
    [0.3, 0.12, 0.98],
    [0.2, 0.02, 1.42],
  ],
  leftArm: [
    [0, -0.2, 1.4],
    [0.2, -0.24, 1.02],
    [0.42, -0.1, 0.92],
  ],
  rightLeg: [
    [0, 0.1, 0.92],
    [0.44, 0.14, 0.9],
    [0.36, 0.14, 0.44],
  ],
  leftLeg: [
    [0, -0.1, 0.92],
    [0.44, -0.14, 0.88],
    [0.4, -0.14, 0.44],
  ],
};

const raise = (solids: Solid[], height: number) =>
  solids.map((solid) => place(solid, [0, 0, height], 0));

const onPedestal = (statue: Solid[], height: number): Solid[] => [
  block([0, 0, height / 2 - 0.04], [0.8, 0.8, height - 0.08]),
  block([0, 0, height - 0.04], [0.95, 0.95, 0.08]),
  block([0, 0, 0.06], [1, 1, 0.12]),
  ...raise(statue, height),
];

export const discusThrower = () =>
  onPedestal(
    [
      ...person(DISCUS_THROWER),
      bone([-0.84, 0.25, 1.68], [-0.84, 0.43, 1.68], 0.11),
    ],
    0.6,
  );

/** Holds out both hands, for a beacon at eye level. */
export const orbBearer = () => onPedestal(person(ORB_BEARER), 0.2);

export const thinker = () => {
  const seat = block([-0.05, 0, 0.6], [0.5, 0.6, 0.4]);
  // Sitting puts his feet on the ground, not where a standing person's are.
  return onPedestal(raise([...person(THINKER), seat], -0.39), 0.55);
};

export function piano(): Solid[] {
  return [
    // The case gets narrower toward the tail.
    block([0, 0, 0.82], [0.7, 1.5, 0.32]),
    block([0.62, -0.1, 0.82], [0.6, 1.3, 0.32]),
    block([1.12, -0.24, 0.82], [0.5, 0.95, 0.32]),
    block([1.5, -0.38, 0.82], [0.35, 0.6, 0.32]),
    // The lid is propped open.
    block([0.75, 0.28, 1.42], [1.7, 1.2, 0.04], { tilt: -0.75 }),
    bone([0.55, -0.55, 0.98], [0.6, -0.08, 1.4], 0.015),
    // Keys and music stand.
    block([-0.45, 0, 0.74], [0.28, 1.4, 0.08]),
    block([-0.18, 0, 1.12], [0.03, 0.8, 0.28]),
    ...(
      [
        [-0.2, -0.6],
        [-0.2, 0.6],
        [1.45, -0.35],
      ] as const
    ).map(([x, y]) => bone([x, y, 0.04], [x, y, 0.66], 0.05)),
    block([-1.05, 0, 0.48], [0.38, 0.8, 0.08]),
    ...[-0.32, 0.32].map((y) => bone([-1.05, y, 0], [-1.05, y, 0.45], 0.03)),
  ];
}

export function harp(): Solid[] {
  const neck: Vec3[] = [
    [-0.35, 0, 1.45],
    [0, 0, 1.62],
    [0.4, 0, 1.55],
    [0.6, 0, 1.75],
  ];
  return [
    ...chain(neck, 0.05),
    bone([0.6, 0, 1.75], [0.55, 0, 0.12], 0.045),
    bone([-0.35, 0, 1.45], [0.4, 0, 0.15], 0.08),
    ...Array.from({ length: 9 }, (_, index) => {
      const share = (index + 0.5) / 9;
      const x = between(-0.3, 0.5, share);
      return bone([x, 0, 1.55], [x, 0, between(1.35, 0.2, share)], 0.008);
    }),
    block([0.45, 0, 0.06], [0.5, 0.35, 0.12]),
  ];
}

/** Planets on wires, in the order they circle the sun, which is a beacon. */
export function planets(): Solid[] {
  const spheres = [
    { at: [1.1, 0.5, 2.3], size: 0.09 },
    { at: [1.3, -1, 2.1], size: 0.15 },
    { at: [2.2, 0.8, 2.25], size: 0.17 },
    { at: [-1.6, 0.9, 2.05], size: 0.11 },
    { at: [3.4, -0.7, 2.15], size: 0.38 },
    { at: [-3.2, -0.6, 2.2], size: 0.32 },
    { at: [-2.4, 1.7, 2.3], size: 0.2 },
    { at: [4.6, 1.2, 2.3], size: 0.19 },
  ] satisfies { at: Vec3; size: number }[];
  const ring = Array.from({ length: 28 }, (_, index): Vec3 => {
    const angle = (index / 27) * Math.PI * 2;
    return [
      -3.2 + Math.cos(angle) * 0.62,
      -0.6 + Math.sin(angle) * 0.6,
      2.2 + Math.cos(angle) * 0.2,
    ];
  });
  return [
    ...spheres.flatMap(({ at, size }) => [
      ball(at, size),
      bone([at[0], at[1], at[2] + size], [at[0], at[1], 3.4], 0.006),
    ]),
    bone([0, 0, 2.4], [0, 0, 3.4], 0.006),
    ...chain(ring, 0.03),
  ];
}

export function rocket(): Solid[] {
  return [
    ...chain(
      [
        [0, 0, 0.6],
        [0, 0, 1.4],
        [0, 0, 2.1],
        [0, 0, 2.5],
        [0, 0, 2.85],
      ],
      0.34,
      0.06,
    ),
    bone([0, 0, 0.35], [0, 0, 0.6], 0.2),
    ...[0, 1, 2, 3].map((side) => {
      const turn = (side * Math.PI) / 2;
      return block(
        [Math.cos(turn) * 0.45, Math.sin(turn) * 0.45, 0.45],
        [0.5, 0.05, 0.75],
        { turn },
      );
    }),
  ];
}

export function sarcophagus(): Solid[] {
  return [
    block([0, 0, 0.3], [2.3, 0.95, 0.6]),
    block([0, 0, 0.64], [2.45, 1.1, 0.08]),
    // The mummy's case lies on top.
    ...chain(
      [
        [-0.95, 0, 0.82],
        [-0.35, 0, 0.86],
        [0.35, 0, 0.88],
      ],
      0.17,
      0.26,
    ),
    bone([0.35, -0.14, 0.86], [0.35, 0.14, 0.86], 0.22),
    ball([0.82, 0, 0.92], 0.18),
    bone([-0.98, 0, 0.8], [-0.98, 0, 1], 0.12),
    bone([0.15, -0.2, 1.08], [0.4, 0.12, 1.12], 0.045),
    bone([0.15, 0.2, 1.08], [0.4, -0.12, 1.12], 0.045),
  ];
}

/** Somebody pushed the lid aside. There's room for a beacon at its east end. */
export function openSarcophagus(): Solid[] {
  return [
    block([0, 0, 0.06], [2.3, 0.95, 0.12]),
    ...[-0.43, 0.43].map((y) => block([0, y, 0.34], [2.3, 0.09, 0.56])),
    ...[-1.1, 1.1].map((x) => block([x, 0, 0.34], [0.09, 0.95, 0.56])),
    block([-0.75, 0.1, 0.67], [1.5, 1.05, 0.09], { turn: 0.22 }),
  ];
}

/** Eggs in a ring of branches, with a gap in the middle for one more. */
export function nest(): Solid[] {
  const ring = Array.from({ length: 13 }, (_, index): Vec3 => {
    const angle = (index / 12) * Math.PI * 2;
    return [
      Math.cos(angle) * 0.6,
      Math.sin(angle) * 0.6,
      0.09 + 0.04 * Math.sin(index * 2.6),
    ];
  });
  const eggs = [0.4, 1.7, 2.8, 4.1, 5.3].map((angle) => {
    const [x, y] = [Math.cos(angle) * 0.34, Math.sin(angle) * 0.34];
    return bone([x, y, 0.13], [x * 0.9, y * 0.9, 0.2], 0.1);
  });
  return [...chain(ring, 0.09), ...eggs];
}

/** Sits up straight, facing east. */
export function catStatue(): Solid[] {
  return onPedestal(
    [
      ...chain(
        [
          [-0.18, 0, 0.2],
          [-0.02, 0, 0.55],
          [0.06, 0, 0.8],
        ],
        0.2,
        0.13,
      ),
      ball([0.1, 0, 1], 0.13),
      bone([0.12, 0, 0.98], [0.24, 0, 0.94], 0.06),
      ...[-0.08, 0.08].flatMap((y): Solid[] => [
        bone([0.06, y, 1.08], [0.05, y * 1.25, 1.24], 0.035),
        bone([0.1, y, 0.7], [0.16, y, 0.05], 0.05),
        bone([-0.15, y * 2, 0.12], [0.1, y * 2, 0.06], 0.08),
      ]),
      ...chain(
        [
          [-0.35, 0, 0.08],
          [-0.45, 0.2, 0.05],
          [-0.25, 0.32, 0.05],
        ],
        0.04,
      ),
    ],
    0.7,
  );
}

export function column(height: number): Solid[] {
  return [
    bone([0, 0, -0.3], [0, 0, height + 0.3], 0.26),
    block([0, 0, 0.1], [0.75, 0.75, 0.2]),
    block([0, 0, height - 0.12], [0.75, 0.75, 0.24]),
  ];
}

export const bench = (): Solid[] => [
  block([0, 0, 0.44], [1.8, 0.45, 0.08]),
  ...[-0.7, 0.7].map((x) => block([x, 0, 0.2], [0.08, 0.4, 0.4])),
];

/** An empty frame on a wall behind it, with the canvas set back. */
export const painting = (width: number, height: number): Solid[] => [
  block([-width / 2, 0, 1.65], [0.1, 0.09, height + 0.1]),
  block([width / 2, 0, 1.65], [0.1, 0.09, height + 0.1]),
  block([0, 0, 1.65 - height / 2], [width, 0.09, 0.1]),
  block([0, 0, 1.65 + height / 2], [width, 0.09, 0.1]),
];

export const crates = (): Solid[] => [
  block([0, 0, 0.45], [0.9, 0.9, 0.9], { turn: 0.15 }),
  block([0.95, 0.15, 0.35], [0.7, 0.7, 0.7], { turn: -0.3 }),
  block([0.1, 0.05, 1.2], [0.6, 0.6, 0.6], { turn: 0.5 }),
];

export const shelves = (): Solid[] => [
  ...[-1, 1].flatMap((x) =>
    [-0.22, 0.22].map((y) => bone([x, y, 0], [x, y, 2.2], 0.03)),
  ),
  ...[0.3, 0.95, 1.6, 2.2].map((z) => block([0, 0, z], [2.1, 0.5, 0.04])),
  block([-0.6, 0, 0.55], [0.5, 0.4, 0.42]),
  block([0.35, 0, 1.15], [0.6, 0.4, 0.34]),
  ball([-0.55, 0, 1.13], 0.16),
  ball([0.7, 0, 1.76], 0.14),
  block([-0.2, 0, 1.78], [0.4, 0.35, 0.3]),
];

export const desk = (): Solid[] => [
  block([0, 0, 0.52], [0.6, 2.6, 1.04]),
  block([0, 0, 1.07], [0.8, 2.8, 0.06]),
  block([0.1, 0.6, 1.3], [0.05, 0.5, 0.36], { turn: 0.2 }),
  ...chain(
    [
      [0.1, -0.8, 1.1],
      [0.1, -0.8, 1.45],
      [-0.12, -0.8, 1.55],
    ],
    0.02,
  ),
  ball([-0.16, -0.8, 1.5], 0.09),
];

/** Posts with a rope sagging between them. */
export function barrier(posts: [x: number, y: number][]): Solid[] {
  return posts.flatMap(([x, y], index): Solid[] => {
    const post = [
      bone([x, y, 0.03], [x, y, 0.95], 0.03),
      ball([x, y, 1], 0.05),
      bone([x, y, 0.02], [x, y, 0.04], 0.16),
    ];
    const next = posts[index + 1];
    if (!next) return post;
    const rope = Array.from({ length: 6 }, (_, step): Vec3 => {
      const share = step / 5;
      return [
        between(x, next[0], share),
        between(y, next[1], share),
        0.9 - 0.22 * Math.sin(share * Math.PI),
      ];
    });
    return [...post, ...chain(rope, 0.018)];
  });
}
