import * as THREE from "three";

import { createBulb } from "./bulb.js";
import {
  extrude,
  projectTexture,
  roundedBox,
  spinFacing,
  traceRoundedBox,
} from "./shapes.js";

const PIXELS_PER_UNIT = 100;
const KNOB_RIDGES = 18;

/** Builds the telegraph around the origin, facing up the z axis. */
export function createMachine(layout, materials, isOn) {
  const { width, height, frame, trim } = layout;
  const machine = new THREE.Group();

  const toX = (x) => (x - width / 2) / PIXELS_PER_UNIT;
  const toY = (y) => (height / 2 - y) / PIXELS_PER_UNIT;
  const toPoint = ([x, y]) => new THREE.Vector2(toX(x), toY(y));
  const toBox = ([left, top, boxWidth, boxHeight], margin = 0) => ({
    x: toX(left - margin),
    y: toY(top + boxHeight + margin),
    width: (boxWidth + 2 * margin) / PIXELS_PER_UNIT,
    height: (boxHeight + 2 * margin) / PIXELS_PER_UNIT,
  });

  const add = (geometry, material, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    machine.add(mesh);
    return mesh;
  };

  const addFrame = () => {
    const [right, bottom] = [width - frame, height - frame];
    const outer = [
      [0, 0],
      [width, 0],
      [width, height],
      [0, height],
    ];
    const inner = [
      [frame, frame],
      [right, frame],
      [right, bottom],
      [frame, bottom],
    ];
    // Four beams, meeting in diagonal joints.
    outer.forEach((corner, i) => {
      const next = (i + 1) % 4;
      const beam = [corner, outer[next], inner[next], inner[i]].map(toPoint);
      const geometry = extrude(
        new THREE.Shape(beam),
        0.62,
        0.02 + frame / 600,
        6,
      );
      projectTexture(geometry, 0.14, {
        isTurned: i % 2 === 1,
        offset: i * 0.23,
      });
      add(geometry, materials.wood, 0, 0, -0.2);
    });
  };

  const addFaceplate = () => {
    // Reaches a little under the frame.
    const inset = frame - 4;
    const plate = new THREE.Shape(
      [
        [inset, inset],
        [width - inset, inset],
        [width - inset, height - inset],
        [inset, height - inset],
      ].map(toPoint),
    );
    const cut = (box, radius) =>
      plate.holes.push(traceRoundedBox(new THREE.Path(), toBox(box), radius));
    cut(layout.paper, 0.03);
    cut(layout.display, 0.08);
    cut(layout.strip, 0.06);
    cut(layout.desk, 0.14);
    add(
      projectTexture(extrude(plate, 0.3, 0.02, 3), 0.5),
      materials.paintedMetal,
      0,
      0,
      -0.3,
    );
  };

  /** What shows at the bottom of an opening. */
  const addFloor = (opening, depth, material, textureScale) => {
    const box = toBox(opening, 6);
    const plane = new THREE.PlaneGeometry(box.width, box.height);
    plane.translate(box.x + box.width / 2, box.y + box.height / 2, -depth);
    add(projectTexture(plane, textureScale), material);
  };

  const addBezel = (opening, size, radius) => {
    const bezel = roundedBox(toBox(opening, size * trim), radius + 0.05);
    bezel.holes.push(traceRoundedBox(new THREE.Path(), toBox(opening), radius));
    add(extrude(bezel, 0.05, 0.022), materials.brass);
  };

  const addNameplate = () => {
    const box = toBox(layout.nameplate);
    add(extrude(roundedBox(box, 0.06), 0.05, 0.02), materials.brass);
    add(
      new THREE.PlaneGeometry(box.width - 0.06, box.height - 0.06),
      createEngraving(box.height / box.width),
      box.x + box.width / 2,
      box.y + box.height / 2,
      0.0725,
    );
  };

  const addScrew = (x, y, angle, z = 0) => {
    const radius = layout.screw.radius / PIXELS_PER_UNIT;
    const head = [
      [0, 0.05],
      [radius * 0.7, 0.043],
      [radius * 0.95, 0.02],
      [radius, 0],
    ];
    add(spinFacing(head, 40), materials.darkBrass, toX(x), toY(y), z + 0.005);
    add(
      new THREE.BoxGeometry(radius * 1.7, radius * 0.26, 0.012),
      materials.blackPlastic,
      toX(x),
      toY(y),
      z + 0.05,
    ).rotation.z = angle;
  };

  const addButton = (box, material) =>
    add(
      extrude(roundedBox(toBox(box), 0.09), 0.2, 0.05, 6),
      material,
      0,
      0,
      -0.12,
    );

  const addKnob = ([x, y, pixels]) => {
    const radius = pixels / PIXELS_PER_UNIT;
    const base = [
      [0, 0],
      [radius * 1.22, 0],
      [radius * 1.22, 0.015],
      [radius * 1.17, 0.03],
      [0, 0.03],
    ];
    const grip = Array.from({ length: 181 }, (_, i) => {
      const angle = (i / 180) * Math.PI * 2;
      const ridge = Math.max(0, Math.cos(angle * KNOB_RIDGES));
      const distance = radius * (1 - 0.045 * ridge);
      return new THREE.Vector2(
        Math.cos(angle) * distance,
        Math.sin(angle) * distance,
      );
    });
    const cap = [
      [0, 0.02],
      [radius * 0.6, 0.012],
      [radius * 0.64, 0],
    ];
    const place = (geometry, material, z) =>
      add(geometry, material, toX(x), toY(y), z);
    place(spinFacing(base), materials.darkBrass, -0.16);
    place(
      extrude(new THREE.Shape(grip), 0.3, 0.04, 5),
      materials.blackPlastic,
      -0.12,
    );
    place(spinFacing(cap), materials.brass, 0.262);
  };

  const addKey = ([x, y, pixels]) => {
    const radius = pixels / PIXELS_PER_UNIT;
    // Profiles are in radiuses across and units up.
    const place = (profile, material, z) =>
      add(
        spinFacing(profile.map(([across, up]) => [across * radius, up])),
        material,
        toX(x),
        toY(y),
        z,
      );

    const base = [
      [0, 0.05],
      [1.12, 0.05],
      [1.17, 0.035],
      [1.18, 0],
      [0, 0],
    ];
    const ring = [
      [0.98, 0],
      [0.98, 0.1],
      [1, 0.12],
      [1.06, 0.12],
      [1.08, 0.1],
      [1.08, 0],
    ];
    const cap = [
      [0, 0.51],
      [0.2, 0.506],
      [0.4, 0.494],
      [0.56, 0.477],
      [0.66, 0.463],
      [0.7, 0.452],
      [0.715, 0.43],
      [0.755, 0.43],
      [0.775, 0.46],
      [0.84, 0.468],
      [0.89, 0.45],
      [0.925, 0.4],
      [0.93, 0.36],
      [0.93, -0.3],
    ];
    place(base, materials.blackPlastic, -0.16);
    place(ring, materials.darkBrass, -0.12);
    const button = place(cap, materials.brass, isOn ? -0.14 : 0.2);
    // The camera has no perspective, so a pressed key has to be drawn smaller.
    if (isOn) button.scale.set(0.95, 0.95, 1);
  };

  const addBulb = ({ x, y, scale }) => {
    const pixels = scale * PIXELS_PER_UNIT;
    // Holds the socket against the faceplate.
    const plate = [x - 0.75 * pixels, y + 0.72 * pixels];
    const plateSize = [1.5 * pixels, 0.4 * pixels];
    add(
      extrude(roundedBox(toBox([...plate, ...plateSize]), 0.04), 0.03, 0.015),
      materials.brass,
    );
    for (const side of [-1, 1]) {
      const screwX = x + side * 0.6 * pixels;
      addScrew(screwX, y + 0.92 * pixels, side * 0.5, 0.045);
    }

    const bulb = createBulb(materials, isOn);
    if (isOn) {
      const light = new THREE.PointLight("#ffa040", 26 * scale ** 2);
      light.position.set(0, 0.48, 0.1);
      bulb.add(light);
    }
    bulb.scale.setScalar(scale);
    bulb.position.set(toX(x), toY(y), 0.42 * scale);
    machine.add(bulb);
  };

  addFrame();
  addFaceplate();
  addFloor(layout.paper, 0.1, materials.paper, 0.9);
  addFloor(layout.display, 0.2, materials.screen, 1);
  addFloor(layout.strip, 0.18, materials.screen, 1);
  addFloor(layout.desk, 0.16, materials.leather, 0.3);
  addBezel(layout.paper, 9, 0.05);
  addBezel(layout.display, 9, 0.1);
  addBezel(layout.strip, 7, 0.08);
  addNameplate();

  const { inset } = layout.screw;
  addScrew(inset, inset, 0.7);
  addScrew(width - inset, inset, -0.3);
  addScrew(inset, height - inset, 1.4);
  addScrew(width - inset, height - inset, 0.2);

  addButton(layout.transmitButton, materials.bakelite);
  addButton(layout.sheetButton, materials.darkBakelite);
  layout.knobs.forEach(addKnob);
  addKey(layout.key);
  addBulb(layout.bulb);
  return machine;
}

/** Brass with dark lettering that isn't metallic. */
function createEngraving(aspect) {
  const draw = (background, ink) => {
    const canvas = document.createElement("canvas");
    canvas.width = 1600;
    canvas.height = Math.round(1600 * aspect);
    const { height } = canvas;

    const ctx = canvas.getContext("2d");
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, 1600, height);
    ctx.fillStyle = ctx.strokeStyle = ink;
    ctx.lineWidth = 7;
    ctx.strokeRect(46, 46, 1508, height - 92);

    // Centers are off by half of the space after the last letter.
    ctx.textAlign = "center";
    ctx.letterSpacing = "38px";
    ctx.font = "700 172px Courier Prime";
    ctx.fillText("TELEGRAPH", 819, height * 0.56);
    ctx.letterSpacing = "9px";
    ctx.font = "700 58px Courier Prime";
    ctx.fillText("MORSE TRANSMISSION UNIT", 804, height * 0.79);
    return new THREE.CanvasTexture(canvas);
  };

  const map = draw("#cf9a4a", "#1c120a");
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshPhysicalMaterial({
    map,
    metalnessMap: draw("#fff", "#000"),
    metalness: 1,
    roughness: 0.5,
  });
}
