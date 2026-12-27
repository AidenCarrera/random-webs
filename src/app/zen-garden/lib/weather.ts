import {
  AdditiveBlending,
  Color,
  DoubleSide,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  MathUtils,
  Mesh,
  NormalBlending,
  PlaneGeometry,
  ShaderMaterial,
  Vector3,
} from "three";

import type { Air } from "./air";
import type { Weather } from "./look";
import { createRandom } from "./random";

const COUNT = 900;

type Kind = Exclude<Weather, "Clear"> | "Fireflies";

type Style = {
  id: number;
  /** How many of the pieces to show, from 0 to 1. */
  amount: number;
  size: [width: number, height: number];
  fall: number;
  color: string;
};

const STYLES: Record<Kind, Style> = {
  Petals: {
    id: 0,
    amount: 0.42,
    size: [0.14, 0.11],
    fall: 0.55,
    color: "#f9b3c6",
  },
  Rain: { id: 1, amount: 1, size: [0.012, 0.42], fall: 11, color: "#dfe9f2" },
  Snow: {
    id: 2,
    amount: 0.9,
    size: [0.045, 0.045],
    fall: 0.75,
    color: "#ffffff",
  },
  Fireflies: {
    id: 3,
    amount: 0.06,
    size: [0.17, 0.17],
    fall: 0,
    color: "#e4f07a",
  },
};

/** What falls or floats through the air. All of it moves on the graphics card. */
export class WeatherField extends Mesh<
  InstancedBufferGeometry,
  ShaderMaterial
> {
  private kind: Kind | null = null;

  constructor(private air: Air) {
    const random = createRandom(66);
    const geometry = new InstancedBufferGeometry();
    const square = new PlaneGeometry(1, 1);
    geometry.setIndex(square.getIndex());
    geometry.setAttribute("position", square.getAttribute("position"));
    geometry.setAttribute(
      "seed",
      new InstancedBufferAttribute(
        Float32Array.from({ length: COUNT * 4 }, random),
        4,
      ),
    );
    super(
      geometry,
      new ShaderMaterial({
        uniforms: {
          uTime: air.uTime,
          uKind: { value: 0 },
          uAmount: { value: 0 },
          uSize: { value: [1, 1] },
          uFall: { value: 1 },
          uColor: { value: new Color() },
          uLight: { value: new Color() },
          uCenter: { value: new Vector3() },
        },
        vertexShader: /* glsl */ `
          uniform float uTime;
          uniform float uKind;
          uniform vec2 uSize;
          uniform float uFall;
          uniform vec3 uCenter;
          attribute vec4 seed;
          varying vec2 vUv;
          varying float vSeed;
          varying float vFade;
          const vec3 BOX = vec3(26.0, 9.0, 30.0);

          void main() {
            vUv = position.xy * 2.0;
            vSeed = seed.w;
            bool isPetal = uKind < 0.5;
            bool isRain = uKind > 0.5 && uKind < 1.5;
            bool isFirefly = uKind > 2.5;

            vec3 spot = seed.xyz * BOX;
            float height = isFirefly ? 0.25 + seed.y * 1.8 : BOX.y;
            float speed = uFall * (0.75 + seed.w * 0.5);
            spot.y = isFirefly ? height : BOX.y - mod(seed.y * BOX.y + uTime * speed, BOX.y);
            float sway = uTime * (0.4 + seed.x * 0.5) + seed.z * 40.0;
            if (!isRain) spot.xz += vec2(sin(sway), cos(sway * 0.8)) * (isFirefly ? 1.1 : 0.45);
            if (isPetal) spot.x += uTime * 0.5;
            spot.xz = mod(spot.xz - uCenter.xz, BOX.xz) - BOX.xz * 0.5 + uCenter.xz;

            vec2 corner = position.xy * uSize * (0.7 + seed.x * 0.6);
            vec4 view;
            if (isPetal) {
              vec3 turn = vec3(uTime * 1.3 + seed.x * 9.0, uTime * 0.9 + seed.y * 9.0, 0.0);
              vec3 flat3 = vec3(corner, 0.0);
              flat3.yz = mat2(cos(turn.x), sin(turn.x), -sin(turn.x), cos(turn.x)) * flat3.yz;
              flat3.xz = mat2(cos(turn.y), sin(turn.y), -sin(turn.y), cos(turn.y)) * flat3.xz;
              view = viewMatrix * vec4(spot + flat3, 1.0);
            } else if (isRain) {
              view = viewMatrix * vec4(spot + vec3(0.0, corner.y, 0.0), 1.0);
              view.x += corner.x;
            } else {
              view = viewMatrix * vec4(spot, 1.0);
              view.xy += corner;
            }
            vFade = isFirefly
              ? pow(0.5 + 0.5 * sin(uTime * (0.7 + seed.x) + seed.y * 30.0), 3.0)
              : smoothstep(0.0, 0.6, spot.y) * smoothstep(BOX.y, BOX.y - 1.5, spot.y);
            gl_Position = projectionMatrix * view;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uKind;
          uniform float uAmount;
          uniform vec3 uColor;
          uniform vec3 uLight;
          varying vec2 vUv;
          varying float vSeed;
          varying float vFade;
          void main() {
            if (vSeed > uAmount) discard;
            float edge = length(vUv);
            float alpha;
            if (uKind < 0.5) alpha = smoothstep(1.0, 0.85, length(vUv * vec2(1.0, 1.2 + vUv.x * 0.4)));
            else if (uKind < 1.5) alpha = 0.34 * (1.0 - abs(vUv.y));
            else if (uKind < 2.5) alpha = smoothstep(1.0, 0.35, edge) * 0.95;
            else alpha = pow(max(1.0 - edge, 0.0), 2.4) + smoothstep(0.16, 0.08, edge);
            vec3 light = uKind > 2.5 ? vec3(1.0) : uLight;
            gl_FragColor = vec4(uColor * light, alpha * vFade);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
      }),
    );
    this.frustumCulled = false;
    this.renderOrder = 2;
  }

  update(seconds: number, wanted: Weather, center: Vector3, light: Color) {
    const isDark = this.air.uLamps.value > 0.85;
    const kind = wanted === "Clear" ? (isDark ? "Fireflies" : null) : wanted;
    const { uniforms } = this.material;
    const goal = kind && kind === this.kind ? STYLES[kind].amount : 0;
    uniforms.uAmount.value = MathUtils.damp(
      uniforms.uAmount.value,
      goal,
      goal ? 1.2 : 5,
      seconds,
    );
    uniforms.uCenter.value.copy(center);
    uniforms.uLight.value.copy(light);

    // The old weather clears up before the new one starts.
    if (kind !== this.kind && uniforms.uAmount.value < 0.01) this.start(kind);
    this.visible = this.kind !== null;

    const { uSnow, uRain } = this.air;
    uSnow.value = MathUtils.damp(
      uSnow.value,
      wanted === "Snow" ? 1 : 0,
      wanted === "Snow" ? 0.16 : 0.7,
      seconds,
    );
    uRain.value = MathUtils.damp(
      uRain.value,
      wanted === "Rain" ? 1 : 0,
      0.8,
      seconds,
    );
  }

  private start(kind: Kind | null) {
    this.kind = kind;
    if (!kind) return;
    const { id, size, fall, color } = STYLES[kind];
    const { uniforms } = this.material;
    uniforms.uKind.value = id;
    uniforms.uSize.value = size;
    uniforms.uFall.value = fall;
    uniforms.uColor.value.set(color);
    this.material.blending =
      kind === "Fireflies" ? AdditiveBlending : NormalBlending;
  }
}
