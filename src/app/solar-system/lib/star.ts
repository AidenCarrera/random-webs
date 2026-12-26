import {
  AdditiveBlending,
  Color,
  Group,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  SphereGeometry,
  type Texture,
} from "three";

import { SPHERE_VERTEX } from "./shaders/chunks";
import {
  CORONA_FRAGMENT,
  FLARE_VERTEX,
  HOLE_FRAGMENT,
  SUN_FRAGMENT,
} from "./shaders/star";
import { STARS, type StarName } from "./stars";

/** How far the glow reaches, and how far a hole bends light, in star sizes. */
const CORONA_SIZE = 7;
const HOLE_SIZE = 8;

/** The glowing ball in the middle, or the hole that took its place. */
export class Star {
  readonly group = new Group();
  readonly shine = new Color();
  /** How much of its surroundings it hides, in star sizes. */
  glare = 1;
  private time = { value: 0 };
  private burst = { value: 0 };
  private colors = { value: [new Color(), new Color(), new Color()] };
  private radius = { value: 1 };
  private sun: Group;
  private hole: Mesh;

  constructor(sky: Texture) {
    const { time, burst, colors, radius } = this;
    const ball = new Mesh(
      new SphereGeometry(1, 64, 48),
      new ShaderMaterial({
        vertexShader: SPHERE_VERTEX,
        fragmentShader: SUN_FRAGMENT,
        uniforms: { colors, time },
      }),
    );
    const corona = new Mesh(
      new PlaneGeometry(2, 2),
      new ShaderMaterial({
        vertexShader: FLARE_VERTEX,
        fragmentShader: CORONA_FRAGMENT,
        uniforms: { colors, time, burst, size: { value: CORONA_SIZE } },
        blending: AdditiveBlending,
        depthWrite: false,
        transparent: true,
      }),
    );
    corona.frustumCulled = false;
    this.sun = new Group().add(ball, corona);

    this.hole = new Mesh(
      new PlaneGeometry(2, 2),
      new ShaderMaterial({
        vertexShader: FLARE_VERTEX,
        fragmentShader: HOLE_FRAGMENT,
        uniforms: {
          sky: { value: sky },
          size: { value: HOLE_SIZE },
          radius,
          time,
        },
        depthWrite: false,
        transparent: true,
      }),
    );
    this.hole.frustumCulled = false;
    // Behind the stars, which bend around it on their own.
    this.hole.renderOrder = -2;
    this.group.add(this.sun, this.hole);
  }

  show(name: StarName) {
    const { size, colors, shine } = STARS[name];
    this.hole.visible = name === "hole";
    this.sun.visible = !this.hole.visible;
    this.glare = this.hole.visible ? 3.5 : 1;
    this.radius.value = size;
    this.group.scale.setScalar(size);
    this.shine.set(shine);
    this.colors.value.forEach((color, index) => color.set(colors[index]));
  }

  /** Something fell in. */
  flare() {
    this.burst.value = 1;
  }

  update(seconds: number) {
    this.time.value += seconds;
    this.burst.value *= Math.exp(-2 * seconds);
  }
}
