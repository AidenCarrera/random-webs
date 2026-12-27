import {
  AdditiveBlending,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Group,
  MathUtils,
  Mesh,
  RingGeometry,
  ShaderMaterial,
  SphereGeometry,
  Vector2,
  Vector3,
  Vector4,
  type Texture,
} from "three";

import { LOOKS } from "./looks";
import type { Spot } from "./orbit";
import { SPHERE_VERTEX } from "./shaders/chunks";
import { AIR_FRAGMENT, PLANET_FRAGMENT, RING_FRAGMENT } from "./shaders/planet";
import { ORBIT_FRAGMENT, ORBIT_VERTEX } from "./shaders/scenery";
import type { Surfaces } from "./surfaces";
import { LIMITS, toReach, type Outfit, type Planet } from "./system";

const { degToRad, damp } = MathUtils;

const UP = new Vector3(0, 1, 0);
const TURN = Math.PI * 2;
/** From its inner edge to its outer one, in planet sizes. Like Saturn's. */
const RINGS = { from: 1.24, to: 2.33 };
const AIR_SIZE = 1.2;
const ORBIT_STEPS = 360;

const BALL = new SphereGeometry(1, 64, 48);
/** For anything small, since most planets and moons are far away. */
const ROUGH_BALL = new SphereGeometry(1, 24, 16);
const RING = new RingGeometry(RINGS.from, RINGS.to, 128).rotateX(-Math.PI / 2);
const LINE = createLine();

/** A strip that goes once around, for the shader to bend into an orbit. */
function createLine() {
  const angles = new Float32Array((ORBIT_STEPS + 1) * 6);
  const sides = new Float32Array((ORBIT_STEPS + 1) * 2);
  const index = [];
  for (let i = 0; i <= ORBIT_STEPS; i++) {
    angles[i * 6] = angles[i * 6 + 3] = (i / ORBIT_STEPS) * TURN;
    sides[i * 2] = 1;
    sides[i * 2 + 1] = -1;
    const at = i * 2;
    if (i < ORBIT_STEPS) index.push(at, at + 1, at + 2, at + 2, at + 1, at + 3);
  }
  const line = new BufferGeometry();
  line.setAttribute("position", new BufferAttribute(angles, 3));
  line.setAttribute("side", new BufferAttribute(sides, 1));
  line.setIndex(index);
  return line;
}

/** Turns a spot on an orbit into a point in the scene. */
function place(
  { angle, distance }: Spot,
  { tilt, facing }: Planet,
  spread: number,
  target: Vector3,
) {
  const anomaly = angle - degToRad(facing);
  const lean = degToRad(tilt);
  return target
    .set(
      Math.cos(anomaly),
      Math.sin(anomaly) * Math.sin(lean),
      -Math.sin(anomaly) * Math.cos(lean),
    )
    .multiplyScalar(toReach(distance, spread))
    .applyAxisAngle(UP, degToRad(facing));
}

/** The plane a planet's orbit lies in, and angles around the star in it. */
export function getPlane({ tilt, facing }: Planet) {
  const lean = degToRad(tilt);
  const turn = degToRad(facing);
  const ahead = new Vector3(1, 0, 0).applyAxisAngle(UP, turn);
  const side = new Vector3(0, Math.sin(lean), -Math.cos(lean));
  side.applyAxisAngle(UP, turn);
  return {
    normal: ahead.clone().cross(side),
    toAngle: (point: Vector3) =>
      Math.atan2(point.dot(side), point.dot(ahead)) + turn,
  };
}

/** A planet with its air, rings, moons, and the line of its orbit. */
export class World {
  readonly group = new Group();
  readonly orbit: Mesh;
  /** As big as it's drawn, which is never too small to see. */
  radius = 1;
  /** Radians around the star. */
  angle = 0;

  private planetUniforms;
  private orbitUniforms;
  private axis = new Group();
  private ball: Mesh;
  private air: Mesh;
  private rings: Mesh;
  private moons: Mesh[] = [];
  private moonMap = { value: null as Texture | null };
  private isReady = false;
  private growth = 0;
  private shake = 0;
  private turned = 0;
  private nextScar = 0;

  /** Both are shared with every other planet. */
  constructor(shine: Color, fill: { value: number }) {
    const common = {
      center: { value: this.group.position },
      radius: { value: 1 },
      hue: { value: 0 },
    };
    this.planetUniforms = {
      ...common,
      map: { value: null as Texture | null },
      cloudMap: { value: null as Texture | null },
      cityMap: { value: null as Texture | null },
      ringMap: { value: null as Texture | null },
      shine: { value: shine },
      airColor: { value: new Color() },
      axis: { value: new Vector3() },
      rings: { value: new Vector2() },
      scars: { value: Array.from({ length: 4 }, () => new Vector4()) },
      air: { value: 0 },
      relief: { value: 0 },
      clouds: { value: 0 },
      cloudDrift: { value: 0 },
      sea: { value: 0 },
      lava: { value: 0 },
      cities: { value: 0 },
      fill,
    };
    this.orbitUniforms = {
      ...common,
      color: { value: new Color() },
      reach: { value: 1 },
      stretch: { value: 0 },
      tilt: { value: 0 },
      facing: { value: 0 },
      angle: { value: 0 },
      strength: { value: 0 },
      pulse: { value: 0 },
      width: { value: 1 },
      screen: { value: new Vector2(1, 1) },
    };

    const uniforms = this.planetUniforms;
    this.ball = new Mesh(
      BALL,
      new ShaderMaterial({
        vertexShader: SPHERE_VERTEX,
        fragmentShader: PLANET_FRAGMENT,
        uniforms,
      }),
    );
    this.air = new Mesh(
      BALL,
      new ShaderMaterial({
        vertexShader: SPHERE_VERTEX,
        fragmentShader: AIR_FRAGMENT,
        uniforms,
        side: BackSide,
        blending: AdditiveBlending,
        depthWrite: false,
        transparent: true,
      }),
    );
    this.air.scale.setScalar(AIR_SIZE);
    this.rings = new Mesh(
      RING,
      new ShaderMaterial({
        vertexShader: SPHERE_VERTEX,
        fragmentShader: RING_FRAGMENT,
        uniforms: { ...uniforms, rings: { value: toRange(RINGS) } },
        side: DoubleSide,
        depthWrite: false,
        transparent: true,
      }),
    );
    this.axis.add(this.ball, this.rings);
    this.group.add(this.axis, this.air);
    this.addMoons();

    this.orbit = new Mesh(
      LINE,
      new ShaderMaterial({
        vertexShader: ORBIT_VERTEX,
        fragmentShader: ORBIT_FRAGMENT,
        uniforms: this.orbitUniforms,
        side: DoubleSide,
        depthWrite: false,
        transparent: true,
      }),
    );
    this.orbit.frustumCulled = false;
  }

  private addMoons() {
    const { ringMap, shine, scars, fill } = this.planetUniforms;
    const off = { value: 0 };
    const none = { value: null };
    const material = new ShaderMaterial({
      vertexShader: SPHERE_VERTEX,
      fragmentShader: PLANET_FRAGMENT,
      uniforms: {
        map: this.moonMap,
        cloudMap: none,
        cityMap: none,
        ringMap,
        shine,
        airColor: { value: new Color() },
        center: { value: new Vector3() },
        axis: { value: UP },
        rings: { value: new Vector2() },
        scars: { value: scars.value.map(() => new Vector4()) },
        radius: { value: 0.3 },
        relief: { value: 1 },
        hue: off,
        air: off,
        clouds: off,
        cloudDrift: off,
        sea: off,
        lava: off,
        cities: off,
        fill,
      },
    });
    for (let i = 0; i < LIMITS.moons.max; i++) {
      const moon = new Mesh(BALL, material);
      this.moons.push(moon);
      this.axis.add(moon);
    }
  }

  /** Dresses it up like a planet. Returns false until its map has loaded. */
  show(planet: Outfit, surfaces: Surfaces) {
    const look = LOOKS[planet.look];
    const uniforms = this.planetUniforms;
    const map = surfaces.get(planet.look, planet.seed);
    // Keeps the old map while a new one loads.
    if (map) uniforms.map.value = map;
    if (look.clouds)
      uniforms.cloudMap.value = surfaces.getImage("earth-clouds");
    if (look.hasCities)
      uniforms.cityMap.value = surfaces.getImage("earth-lights");
    if (planet.hasRings)
      uniforms.ringMap.value = surfaces.getImage("saturn-rings", "png");
    if (planet.moons > 0) this.moonMap.value = surfaces.getImage("moon");

    uniforms.airColor.value.set(look.color).offsetHSL(planet.hue / 360, 0, 0);
    uniforms.hue.value = degToRad(planet.hue);
    uniforms.air.value = look.air;
    uniforms.relief.value = look.relief;
    uniforms.clouds.value = uniforms.cloudMap.value ? (look.clouds ?? 0) : 0;
    uniforms.sea.value = Number(look.hasSea ?? false);
    uniforms.lava.value = Number(look.hasLava ?? false);
    uniforms.cities.value = Number(look.hasCities ?? false);
    if (planet.hasRings) uniforms.rings.value.copy(toRange(RINGS));
    else uniforms.rings.value.set(0, 0);
    this.rings.visible = planet.hasRings;

    this.axis.rotation.z = degToRad(look.lean);
    uniforms.axis.value.copy(UP).applyQuaternion(this.axis.quaternion);
    this.moons.forEach((moon, index) => {
      moon.visible = index < planet.moons && this.moonMap.value !== null;
    });
    this.isReady ||= map !== null;
    return map !== null;
  }

  move(
    planet: Planet,
    spot: Spot,
    spread: number,
    { pace, seconds }: { pace: number; seconds: number },
  ) {
    const { orbitUniforms: orbit, planetUniforms } = this;
    this.angle = spot.angle;
    place(spot, planet, spread, this.group.position);
    orbit.color.value = planetUniforms.airColor.value;
    orbit.reach.value = toReach(planet.distance, spread);
    orbit.stretch.value = planet.stretch;
    orbit.tilt.value = degToRad(planet.tilt);
    orbit.facing.value = degToRad(planet.facing);
    orbit.angle.value = spot.angle;
    orbit.pulse.value *= Math.exp(-1.6 * seconds);

    this.turned += seconds * pace;
    this.ball.rotation.y = this.turned * LOOKS[planet.look].spin * TURN;
    planetUniforms.cloudDrift.value = this.turned * -0.0015;
    const nearest = planet.hasRings ? RINGS.to + 0.5 : 2.3;
    this.moons.forEach((moon, index) => {
      const away = nearest + index * 0.55;
      const angle = index * 2.4 + (this.turned * 1.1) / away ** 1.5;
      moon.position.set(
        Math.cos(angle) * away,
        Math.sin(angle) * away * 0.12 * (index % 2 ? 1 : -1),
        -Math.sin(angle) * away,
      );
    });

    for (const scar of planetUniforms.scars.value)
      scar.w *= Math.exp(-0.3 * seconds);
  }

  resize(size: number, isClose: boolean, seconds: number) {
    const geometry = isClose ? BALL : ROUGH_BALL;
    for (const mesh of [this.ball, this.air, ...this.moons])
      mesh.geometry = geometry;

    this.growth = damp(this.growth, this.isReady ? 1 : 0, 3.5, seconds);
    this.shake *= Math.exp(-3 * seconds);
    const wobble = 1 + this.shake * 0.12 * Math.cos(this.shake * 40);
    this.radius = Math.max(0.001, size * this.growth * wobble);
    this.group.scale.setScalar(this.radius);
    this.planetUniforms.radius.value = this.radius;
    // Big planets don't have moons that are just as big.
    const moonSize = 0.27 / Math.max(1, size) ** 0.75;
    this.moons.forEach((moon, index) => {
      moon.scale.setScalar(moonSize * (1 - (index % 3) * 0.2));
    });
  }

  drawOrbit(strength: number, width: number, screen: Vector2) {
    this.orbit.visible = strength > 0.01;
    this.orbitUniforms.strength.value = strength * this.growth;
    this.orbitUniforms.width.value = width;
    this.orbitUniforms.screen.value.copy(screen);
  }

  /** Lights up its orbit for a moment. */
  pulse() {
    this.orbitUniforms.pulse.value = 1;
  }

  /** Leaves a glowing mark where something hit it. */
  hit(point: Vector3) {
    const { scars } = this.planetUniforms;
    const spot = this.ball.worldToLocal(point.clone()).normalize();
    scars.value[this.nextScar].set(spot.x, spot.y, spot.z, 1);
    this.nextScar = (this.nextScar + 1) % scars.value.length;
    this.shake = 1;
  }

  dispose() {
    for (const { material } of [
      this.ball,
      this.air,
      this.rings,
      this.orbit,
      ...this.moons,
    ])
      (material as ShaderMaterial).dispose();
  }
}

const toRange = ({ from, to }: { from: number; to: number }) =>
  new Vector2(from, to);
