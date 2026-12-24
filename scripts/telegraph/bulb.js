import * as THREE from "three";

import { spin } from "./shapes.js";

const GLASS_OUTLINE = [
  [0.21, -0.42],
  [0.22, -0.3],
  [0.3, -0.08],
  [0.47, 0.18],
  [0.565, 0.45],
  [0.53, 0.74],
  [0.38, 0.97],
  [0.16, 1.08],
  [0, 1.1],
];

const toVectors = (points) =>
  points.map(([x, y, z = 0]) => new THREE.Vector3(x, y, z));

function createGlass() {
  const outline = new THREE.CatmullRomCurve3(toVectors(GLASS_OUTLINE));
  return spin(outline.getPoints(60).map(({ x, y }) => [Math.max(1e-4, x), y]));
}

function createThread() {
  return spin(
    Array.from({ length: 61 }, (_, i) => [
      0.225 + 0.016 * Math.sin(i * 0.9),
      -0.72 + i * 0.0055,
    ]),
  );
}

/** Zigzags up and down around the middle of the bulb. */
function createFilament() {
  const corners = Array.from({ length: 9 }, (_, i) => {
    const angle = (i / 9) * Math.PI * 1.75 - 0.4;
    const isTop = i % 2 === 1;
    const radius = isTop ? 0.17 : 0.24;
    return new THREE.Vector3(
      Math.cos(angle) * radius,
      isTop ? 0.8 : 0.16,
      Math.sin(angle) * radius,
    );
  });

  const path = new THREE.CurvePath();
  corners.slice(1).forEach((corner, i) => {
    path.add(new THREE.LineCurve3(corners[i], corner));
  });
  return new THREE.TubeGeometry(path, 200, 0.011, 8);
}

function createSupport(side) {
  const curve = new THREE.CatmullRomCurve3(
    toVectors([
      [side * 0.03, 0.04],
      [side * 0.12, 0.12],
      [side * 0.2, 0.2, 0.02],
    ]),
  );
  return new THREE.TubeGeometry(curve, 20, 0.008, 6);
}

/** An Edison bulb standing in its socket, around its own center. */
export function createBulb(materials, isLit) {
  const bulb = new THREE.Group();
  const add = (geometry, material) =>
    bulb.add(new THREE.Mesh(geometry, material));

  add(createGlass(), materials.glass);
  add(createThread(), materials.brass);
  add(createFilament(), isLit ? materials.hotFilament : materials.coldFilament);
  add(createSupport(-1), materials.wire);
  add(createSupport(1), materials.wire);

  const stem = [
    [0, 0.08],
    [0.05, 0.06],
    [0.06, -0.1],
    [0.11, -0.35],
    [0.12, -0.42],
  ];
  add(spin(stem), materials.frostedGlass);

  const collar = [
    [0.31, -0.74],
    [0.325, -0.72],
    [0.325, -0.67],
    [0.305, -0.65],
    [0.24, -0.65],
  ];
  add(spin(collar), materials.darkBrass);

  const socket = [
    [0, -1.12],
    [0.42, -1.12],
    [0.44, -1.09],
    [0.44, -0.98],
    [0.34, -0.9],
    [0.3, -0.72],
    [0.27, -0.7],
    [0.2, -0.7],
  ];
  add(spin(socket), materials.blackPlastic);
  return bulb;
}
