import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Line,
  LineBasicMaterial,
  MathUtils,
  Mesh,
  Points,
  RingGeometry,
  ShaderMaterial,
  type Color,
  type Vector3,
} from "three";

import { getYear } from "./orbit";
import {
  BELT_VERTEX,
  DOT_FRAGMENT,
  ZONE_FRAGMENT,
  ZONE_VERTEX,
} from "./shaders/scenery";
import { fromReach, getZone, toReach, type System } from "./system";

const FARTHEST_ZONE = 120;
const ROCKS = 2600;
/** Between Mars and Jupiter, in astronomical units. */
const BELT = { from: 2.15, to: 3.35 };
/** The rocks here go around once per turn. The shader works out the others. */
const BELT_REACH = 30;

/** A green glow wherever water would be liquid. */
export class Zone extends Mesh<RingGeometry, ShaderMaterial> {
  constructor() {
    super(
      new RingGeometry(1, FARTHEST_ZONE, 96),
      new ShaderMaterial({
        vertexShader: ZONE_VERTEX,
        fragmentShader: ZONE_FRAGMENT,
        uniforms: {
          from: { value: 1 },
          to: { value: 2 },
          strength: { value: 0 },
        },
        side: DoubleSide,
        blending: AdditiveBlending,
        depthWrite: false,
        transparent: true,
      }),
    );
    this.rotation.x = -Math.PI / 2;
  }

  update(seconds: number, system: System, isShown: boolean) {
    const zone = getZone(system);
    const { from, to, strength } = this.material.uniforms;
    const wanted = isShown && zone ? 1 : 0;
    strength.value = MathUtils.damp(strength.value, wanted, 5, seconds);
    this.visible = strength.value > 0.01;
    if (!zone) return;
    from.value = toReach(zone.from, system.spread);
    to.value = toReach(zone.to, system.spread);
  }
}

/** Thousands of asteroids. */
export class Belt extends Points<BufferGeometry, ShaderMaterial> {
  constructor(shine: Color) {
    const rocks = new Float32Array(ROCKS * 4);
    const from = toReach(BELT.from, 1);
    const to = toReach(BELT.to, 1);
    for (let i = 0; i < ROCKS; i++) {
      const across = (Math.random() + Math.random()) / 2;
      const height = (Math.random() + Math.random() - 1) * 0.9;
      const size = 0.5 + Math.random() ** 6 * 2.5;
      const reach = from + across * (to - from);
      rocks.set([Math.random(), reach, height, size], i * 4);
    }
    const geometry = new BufferGeometry();
    const positions = new Float32Array(ROCKS * 3);
    geometry.setAttribute("position", new BufferAttribute(positions, 3));
    geometry.setAttribute("rock", new BufferAttribute(rocks, 4));
    super(
      geometry,
      new ShaderMaterial({
        vertexShader: BELT_VERTEX,
        fragmentShader: DOT_FRAGMENT,
        uniforms: {
          turns: { value: 0 },
          pixels: { value: 1 },
          strength: { value: 1 },
          shine: { value: shine },
        },
        blending: AdditiveBlending,
        depthWrite: false,
        transparent: true,
      }),
    );
    this.frustumCulled = false;
  }

  update({ hasBelt, spread, mass }: System, days: number, strength: number) {
    this.visible = hasBelt;
    const { uniforms } = this.material;
    uniforms.turns.value = days / getYear(fromReach(BELT_REACH, spread), mass);
    uniforms.strength.value = strength;
  }
}

/** The path a comet is about to take, fading into the distance. */
export class AimLine extends Line<BufferGeometry, LineBasicMaterial> {
  constructor() {
    super(
      new BufferGeometry(),
      new LineBasicMaterial({
        vertexColors: true,
        blending: AdditiveBlending,
        depthWrite: false,
        transparent: true,
      }),
    );
    this.frustumCulled = false;
    this.visible = false;
  }

  show(path: Vector3[]) {
    const colors = path.flatMap((_, index) => {
      const light = 1 - index / path.length;
      return [0.55 * light, 0.8 * light, light];
    });
    // Buffers can't grow, and every path has a different length.
    this.geometry.dispose();
    this.geometry = new BufferGeometry().setFromPoints(path);
    this.geometry.setAttribute(
      "color",
      new BufferAttribute(new Float32Array(colors), 3),
    );
    this.visible = true;
  }
}
