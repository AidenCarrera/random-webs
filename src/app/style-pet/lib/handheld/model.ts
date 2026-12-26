import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";

import type { Button } from "../buttons";
import { ART_HEIGHT, ART_WIDTH } from "../games";
import { HEIGHT, Lcd, WIDTH } from "../lcd";
import {
  createLcdMaterial,
  createMaterials,
  createPictureTexture,
} from "./materials";

/** One unit is about a centimeter. */
export const BODY = { width: 8.2, height: 13.4 };
const FRONT = 1.2;
const BACK = 1.5;
const BEVEL = 0.3;
/** How far the plates reach that close off the holes. */
const FRONT_PLATE = 0.45;
const BACK_PLATE = 0.4;

const LCD_WIDTH = 5.76;
const LCD_HEIGHT = (LCD_WIDTH * HEIGHT) / WIDTH;
const LCD_MIDDLE = 2.95;

const PAD = { x: -2.2, y: -2.45, reach: 1.06, half: 0.37 };
const ROUND_RADIUS = 0.52;
const ROUND_PLACES = {
  A: { x: 2.72, y: -1.95 },
  B: { x: 0.98, y: -2.7 },
};
const BAY = { y: -3.1, width: 5.7, height: 2.9 };
const NOTCH = { width: 6, depth: 5.1 };
const TILT = 0.4;

/** What a press on the model can hit. */
export type Part =
  | { kind: "button"; button: Button }
  | { kind: "pad" | "screen" | "switch" | "wheel" }
  | { kind: "cartridge" | "door" | "bay" }
  | { kind: "battery"; index: number };

function traceRoundedBox<Shape extends THREE.Path>(
  path: Shape,
  {
    width,
    height,
    x = 0,
    y = 0,
  }: Record<"width" | "height", number> & {
    x?: number;
    y?: number;
  },
  radius: number,
  /** The corner at the bottom right can be rounder. */
  lastRadius = radius,
) {
  const [left, right] = [x - width / 2, x + width / 2];
  const [bottom, top] = [y - height / 2, y + height / 2];
  path.moveTo(left + radius, bottom);
  path.lineTo(right - lastRadius, bottom);
  path.absarc(
    right - lastRadius,
    bottom + lastRadius,
    lastRadius,
    -Math.PI / 2,
    0,
    false,
  );
  path.lineTo(right, top - radius);
  path.absarc(right - radius, top - radius, radius, 0, Math.PI / 2, false);
  path.lineTo(left + radius, top);
  path.absarc(left + radius, top - radius, radius, Math.PI / 2, Math.PI, false);
  path.lineTo(left, bottom + radius);
  path.absarc(
    left + radius,
    bottom + radius,
    radius,
    Math.PI,
    Math.PI * 1.5,
    false,
  );
  return path;
}

/** Extrudes with soft edges, which three.js would give flat facets. */
function extrude(shape: THREE.Shape, depth: number, bevel: number) {
  const geometry = toCreasedNormals(
    new THREE.ExtrudeGeometry(shape, {
      depth: depth - bevel * 2,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: bevel > 0.1 ? 8 : 3,
      curveSegments: 28,
    }).translate(0, 0, bevel),
    0.7,
  );
  // The flat faces have to stay flat, or their triangles would show.
  const { position, normal } = geometry.attributes;
  for (let corner = 0; corner < position.count; corner += 3) {
    const z = position.getZ(corner);
    const isFlat = [1, 2].every(
      (next) => Math.abs(position.getZ(corner + next) - z) < 1e-5,
    );
    if (!isFlat) continue;
    for (let next = 0; next < 3; next++)
      normal.setXYZ(corner + next, 0, 0, z > depth / 2 ? 1 : -1);
  }
  return geometry;
}

/** The outline of the body, or a little inside of it. */
const createOutline = (inset: number) =>
  traceRoundedBox(
    new THREE.Shape(),
    { width: BODY.width - inset * 2, height: BODY.height - inset * 2 },
    1 - inset * 0.8,
    2.5 - inset,
  );

/** The back, with an open slot at the top for the cartridge. */
function createBackOutline() {
  const half = BODY.width / 2 - BEVEL;
  const top = BODY.height / 2 - BEVEL;
  const notch = NOTCH.width / 2;
  const floor = top - NOTCH.depth;
  const big = 2.5 - BEVEL;
  const small = 1 - BEVEL * 0.8;
  const quarter = Math.PI / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-half + small, -top);
  shape.lineTo(half - big, -top);
  shape.absarc(half - big, -top + big, big, -quarter, 0, false);
  shape.lineTo(half, top - 0.5);
  shape.absarc(half - 0.4, top - 0.4, 0.4, 0, quarter, false);
  shape.lineTo(notch, top);
  shape.lineTo(notch, floor);
  shape.lineTo(-notch, floor);
  shape.lineTo(-notch, top);
  shape.lineTo(-half + 0.4, top);
  shape.absarc(-half + 0.4, top - 0.4, 0.4, quarter, Math.PI, false);
  shape.lineTo(-half, -top + small);
  shape.absarc(-half + small, -top + small, small, Math.PI, 3 * quarter, false);
  return shape;
}

function createCross({ reach, half }: typeof PAD) {
  const shape = new THREE.Shape();
  const r = 0.1;
  const corners: [number, number][] = [
    [half, reach],
    [half, half],
    [reach, half],
    [reach, -half],
    [half, -half],
    [half, -reach],
    [-half, -reach],
    [-half, -half],
    [-reach, -half],
    [-reach, half],
    [-half, half],
    [-half, reach],
  ];
  corners.forEach(([x, y], index) => {
    const before = corners[(index + corners.length - 1) % corners.length];
    const after = corners[(index + 1) % corners.length];
    const start = [
      x + Math.sign(before[0] - x) * r,
      y + Math.sign(before[1] - y) * r,
    ] as const;
    if (index === 0) shape.moveTo(...start);
    else shape.lineTo(...start);
    shape.quadraticCurveTo(
      x,
      y,
      x + Math.sign(after[0] - x) * r,
      y + Math.sign(after[1] - y) * r,
    );
  });
  shape.closePath();
  return shape;
}

export function createModel(lcd: Lcd) {
  const materials = createMaterials();
  const group = new THREE.Group();
  /** Everything that can be hit. The shell is there to block the rest. */
  const targets: THREE.Object3D[] = [];

  const add = (
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    parent: THREE.Object3D = group,
  ) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const makeTarget = (mesh: THREE.Object3D, part?: Part) => {
    mesh.userData.part = part;
    targets.push(mesh);
    return mesh;
  };
  /** An invisible box around something that's hard to hit. */
  const addHitBox = (
    part: Part,
    [width, height, depth]: [number, number, number],
    [x, y, z]: [number, number, number],
    parent?: THREE.Object3D,
  ) => {
    const geometry = new THREE.BoxGeometry(width, height, depth);
    const box = add(geometry, materials.hidden, parent);
    box.castShadow = false;
    box.position.set(x, y, z);
    makeTarget(box, part);
  };

  // The front.
  const front = createOutline(BEVEL);
  const addHole = (shape: THREE.Shape, x: number, y: number, r: number) =>
    shape.holes.push(new THREE.Path().absarc(x, y, r, 0, Math.PI * 2, true));
  addHole(front, PAD.x, PAD.y, 1.5);
  for (const { x, y } of Object.values(ROUND_PLACES))
    addHole(front, x, y, ROUND_RADIUS + BEVEL + 0.04);
  makeTarget(add(extrude(front, FRONT, BEVEL), materials.shell));

  // Two plates close the gap between the halves, up to a thin seam.
  const frontPlate = extrude(createOutline(0.05), FRONT_PLATE, 0.045);
  makeTarget(add(frontPlate, materials.shell)).position.z = 0.02;
  const backPlate = extrude(createOutline(0.05), BACK_PLATE, 0.045);
  makeTarget(add(backPlate, materials.shell)).position.z = -BACK_PLATE - 0.02;
  const seam = extrude(createOutline(0.1), 0.2, 0.01);
  add(seam, materials.seam).position.z = -0.1;

  // The back.
  const back = createBackOutline();
  back.holes.push(traceRoundedBox(new THREE.Path(), BAY, 0.3));
  makeTarget(add(extrude(back, BACK, BEVEL), materials.shell)).position.z =
    -BACK;

  // The screen.
  const lens = traceRoundedBox(
    new THREE.Shape(),
    { width: 7.05, height: 6.35, y: 2.88 },
    0.45,
    1.3,
  );
  makeTarget(add(extrude(lens, 0.1, 0.035), materials.lens)).position.z =
    FRONT - 0.04;
  const lcdMaterial = createLcdMaterial(lcd);
  const display = add(
    new THREE.PlaneGeometry(LCD_WIDTH, LCD_HEIGHT),
    lcdMaterial,
  );
  display.castShadow = false;
  display.position.set(0, LCD_MIDDLE, FRONT + 0.064);
  makeTarget(display, { kind: "screen" });
  const glass = add(display.geometry, materials.glass);
  glass.castShadow = false;
  glass.position.set(0, LCD_MIDDLE, FRONT + 0.07);

  const lamp = add(new THREE.CircleGeometry(0.085, 24), materials.light);
  lamp.position.set(-3.2, 4.2, FRONT + 0.064);

  // The buttons. Each is a group that gets pushed in.
  const buttons = new Map<Button, THREE.Object3D>();
  const pad = new THREE.Group();
  pad.position.set(PAD.x, PAD.y, FRONT_PLATE);
  group.add(pad);
  add(extrude(createCross(PAD), 0.98, 0.07), materials.dark, pad);
  const dimple = new THREE.RingGeometry(0.17, 0.23, 32);
  add(dimple, materials.pit, pad).position.z = 0.982;
  const padPit = add(new THREE.CircleGeometry(1.3, 48), materials.pit);
  padPit.position.set(PAD.x, PAD.y, FRONT_PLATE + 0.03);
  addHitBox({ kind: "pad" }, [2.7, 2.7, 0.1], [PAD.x, PAD.y, FRONT + 0.3]);

  const dome = new THREE.LatheGeometry(
    [
      [ROUND_RADIUS, 0],
      [ROUND_RADIUS, 0.8],
      [0.505, 0.88],
      [0.465, 0.945],
      [0.4, 0.98],
      [0.32, 0.985],
      [0.2, 0.965],
      [0, 0.95],
    ].map(([x, y]) => new THREE.Vector2(x, y)),
    48,
  ).rotateX(Math.PI / 2);
  for (const [name, { x, y }] of Object.entries(ROUND_PLACES)) {
    const button = name as "A" | "B";
    const round = new THREE.Group();
    round.position.set(x, y, FRONT_PLATE);
    group.add(round);
    add(dome, materials.berry, round);
    buttons.set(button, round);
    const pit = add(new THREE.CircleGeometry(0.7, 32), materials.pit);
    pit.position.set(x, y, FRONT_PLATE + 0.03);
    addHitBox({ kind: "button", button }, [1.6, 1.6, 0.1], [x, y, FRONT + 0.3]);
  }

  const pill = new THREE.CapsuleGeometry(0.15, 0.6, 8, 20);
  pill.rotateZ(Math.PI / 2);
  const pillRim = traceRoundedBox(
    new THREE.Shape(),
    { width: 1.06, height: 0.46 },
    0.22,
  );
  for (const [button, x] of [
    ["SELECT", -1.18],
    ["START", 0.32],
  ] as const) {
    const holder = new THREE.Group();
    holder.position.set(x, -5.1, FRONT);
    holder.rotation.z = TILT;
    group.add(holder);
    add(
      new THREE.ShapeGeometry(pillRim, 12),
      materials.pit,
      holder,
    ).position.z = 0.004;
    const rubber = new THREE.Group();
    holder.add(rubber);
    add(pill, materials.rubber, rubber);
    buttons.set(button, rubber);
    addHitBox({ kind: "button", button }, [1.35, 1, 0.1], [0, 0, 0.3], holder);
  }

  const hole = new THREE.CircleGeometry(0.095, 20);
  const speaker = new THREE.Group();
  speaker.position.set(2.25, -5.0, FRONT + 0.004);
  speaker.rotation.z = TILT;
  group.add(speaker);
  for (let index = 0; index < 25; index++) {
    const [column, row] = [index % 5, Math.floor(index / 5)];
    const isCorner = column % 4 === 0 && row % 4 === 0;
    if (isCorner) continue;
    add(hole, materials.pit, speaker).position.set(
      (column - 2) * 0.36,
      (row - 2) * 0.36,
      0,
    );
  }

  // The switch at the top, and the volume wheel on the right.
  const power = add(
    new RoundedBoxGeometry(0.85, 0.4, 0.34, 3, 0.07),
    materials.dark,
  );
  power.position.set(-2.3, BODY.height / 2 + 0.04, 0.5);
  const track = new THREE.BoxGeometry(1.7, 0.03, 0.42);
  add(track, materials.pit).position.set(-2.55, BODY.height / 2 - 0.06, 0.5);
  addHitBox(
    { kind: "switch" },
    [2, 0.9, 0.9],
    [-2.55, BODY.height / 2 + 0.3, 0.5],
  );

  const wheel = add(
    new THREE.CylinderGeometry(0.85, 0.85, 0.3, 36).rotateX(Math.PI / 2),
    materials.wheel,
  );
  wheel.position.set(BODY.width / 2 - 0.62, 1.6, 0.5);
  addHitBox(
    { kind: "wheel" },
    [0.8, 2.1, 1],
    [BODY.width / 2 + 0.25, 1.6, 0.5],
  );

  // The slot, with the contacts that the cartridge sits on.
  const slotFloor = new THREE.PlaneGeometry(NOTCH.width - 0.5, NOTCH.depth);
  const slotY = BODY.height / 2 - NOTCH.depth / 2 - 0.15;
  add(slotFloor.rotateY(Math.PI), materials.pit).position.set(
    0,
    slotY,
    -BACK_PLATE - 0.025,
  );
  const contact = new THREE.BoxGeometry(0.1, 0.55, 0.06);
  for (let index = 0; index < 20; index++)
    add(contact, materials.copper).position.set(
      (index - 9.5) * 0.21,
      slotY - NOTCH.depth / 2 + 0.75,
      -BACK_PLATE - 0.03,
    );

  // The cartridge, with the picture of its game.
  const cartridge = new THREE.Group();
  const cartridgeY = BODY.height / 2 - NOTCH.depth / 2 - 0.14;
  cartridge.position.set(0, cartridgeY, -BACK_PLATE - 0.06);
  group.add(cartridge);
  const cart = traceRoundedBox(
    new THREE.Shape(),
    { width: 5.1, height: 4.95 },
    0.15,
  );
  const cartBody = add(
    extrude(cart, 0.8, 0.06).translate(0, 0, -0.8),
    materials.cartridge,
    cartridge,
  );
  makeTarget(cartBody, { kind: "cartridge" });
  for (let index = 0; index < 4; index++) {
    const ridge = new THREE.BoxGeometry(4.2, 0.07, 0.04);
    add(ridge, materials.pit, cartridge).position.set(
      0,
      2.2 - index * 0.17,
      -0.8,
    );
  }
  const art = new Lcd(ART_WIDTH, ART_HEIGHT);
  const artTexture = createPictureTexture(art);
  const paper = new THREE.MeshStandardMaterial({
    color: "#eceade",
    roughness: 0.45,
  });
  const addSticker = (
    texture: THREE.Texture,
    width: number,
    height: number,
    parent?: THREE.Object3D,
  ) => {
    const sticker = new THREE.Group();
    (parent ?? group).add(sticker);
    // Faces the other way, like everything on the back.
    sticker.rotation.y = Math.PI;
    const edge = traceRoundedBox(
      new THREE.Shape(),
      { width: width + 0.24, height: height + 0.24 },
      0.14,
    );
    add(new THREE.ShapeGeometry(edge, 8), paper, sticker);
    const picture = new THREE.MeshStandardMaterial({
      map: texture,
      roughness: 0.4,
    });
    const plane = new THREE.PlaneGeometry(width, height);
    add(plane, picture, sticker).position.z = 0.006;
    return sticker;
  };
  addSticker(artTexture, 4.2, 3, cartridge).position.set(0, -0.45, -0.808);

  const face = new Lcd(36, 34);
  const faceTexture = createPictureTexture(face);
  const faceSticker = addSticker(faceTexture, 1.05, 1, group);
  faceSticker.position.set(-1.9, -5.5, -BACK - 0.006);
  faceSticker.rotation.z = 0.16;

  // The batteries, and the door that hides them.
  const bayFloor = add(
    new THREE.PlaneGeometry(BAY.width, BAY.height),
    materials.pit,
  );
  bayFloor.rotation.y = Math.PI;
  bayFloor.position.set(0, BAY.y, -BACK_PLATE - 0.03);
  makeTarget(bayFloor, { kind: "bay" });

  const batteries = [0.55, -0.55].map((offset, index) => {
    const battery = new THREE.Group();
    battery.position.set(0, BAY.y + offset, -BACK_PLATE - 0.55);
    // They lie in opposite directions.
    battery.rotation.z = index ? Math.PI : 0;
    group.add(battery);
    const cylinder = (radius: number, length: number, x: number) =>
      new THREE.CylinderGeometry(radius, radius, length, 32)
        .rotateZ(Math.PI / 2)
        .translate(x, 0, 0);
    const parts = [
      add(cylinder(0.47, 2.9, -0.7), materials.dark, battery),
      add(cylinder(0.472, 1.4, 1.45), materials.copper, battery),
      add(cylinder(0.17, 0.2, 2.24), materials.metal, battery),
      add(cylinder(0.43, 0.06, -2.18), materials.metal, battery),
    ];
    for (const part of parts) makeTarget(part, { kind: "battery", index });
    return battery;
  });

  const door = new THREE.Group();
  door.position.set(0, BAY.y - BAY.height / 2 + 0.05, -BACK + 0.02);
  group.add(door);
  const doorPlate = traceRoundedBox(
    new THREE.Shape(),
    { width: BAY.width - 0.06, height: BAY.height - 0.06, y: BAY.height / 2 },
    0.26,
  );
  const doorMesh = add(
    extrude(doorPlate, 0.12, 0.04).translate(0, 0, -0.1),
    materials.shell,
    door,
  );
  makeTarget(doorMesh, { kind: "door" });
  for (let index = 0; index < 4; index++) {
    const ridge = add(
      new THREE.CapsuleGeometry(0.035, 1.2 - index * 0.25, 4, 8).rotateZ(
        Math.PI / 2,
      ),
      materials.shell,
      door,
    );
    ridge.position.set(0, BAY.height - 0.35 - index * 0.17, -0.1);
  }

  const screw = new THREE.CylinderGeometry(0.17, 0.17, 0.04, 24);
  screw.rotateX(Math.PI / 2);
  const slot = new THREE.BoxGeometry(0.22, 0.05, 0.05);
  for (const [x, y, turn] of [
    [-3.35, 0.35, 0.4],
    [3.35, 0.35, 1.1],
    [-3.2, -5.75, 0.9],
    [1.5, -5.75, 0.2],
  ]) {
    const holder = new THREE.Group();
    holder.position.set(x, y, -BACK);
    holder.rotation.z = turn;
    group.add(holder);
    add(
      new THREE.CircleGeometry(0.24, 24).rotateY(Math.PI),
      materials.pit,
      holder,
    ).position.z = -0.004;
    add(screw, materials.metal, holder);
    for (const angle of [0, Math.PI / 2])
      add(slot, materials.pit, holder).rotation.z = angle;
  }

  return {
    group,
    targets,
    materials,
    lcdMaterial,
    buttons,
    pad,
    power,
    wheel,
    cartridge,
    cartridgeY,
    batteries,
    door,
    art: { lcd: art, texture: artTexture },
    face: { lcd: face, texture: faceTexture },
    dispose() {
      group.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        object.geometry.dispose();
        for (const value of Object.values(object.material))
          if (value instanceof THREE.Texture) value.dispose();
        object.material.dispose();
      });
      lcdMaterial.uniforms.map.value.dispose();
    },
  };
}

export type Model = ReturnType<typeof createModel>;
