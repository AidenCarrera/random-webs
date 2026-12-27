import {
  Camera,
  CustomBlending,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  OneFactor,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  WebGLRenderTarget,
  type WebGLRenderer,
} from "three";

import { GARDEN_SIZE } from "./garden";

const SIZE = 512;
const LAMP_REACH = 4.2;

type Spot = { x: number; z: number; foot: number; lamp: number };

/** Soft shade under everything on the ground, and the light around lamps. */
export class Halo {
  private target = new WebGLRenderTarget(SIZE, SIZE, { depthBuffer: false });
  private scene = new Scene();
  private camera = new Camera();
  private geometry = new InstancedBufferGeometry();
  private spots = new InstancedBufferAttribute(new Float32Array(0), 4);

  constructor(private renderer: WebGLRenderer) {
    const square = new PlaneGeometry(2, 2);
    this.geometry.setIndex(square.getIndex());
    this.geometry.setAttribute("position", square.getAttribute("position"));
    const mesh = new Mesh(
      this.geometry,
      new ShaderMaterial({
        vertexShader: /* glsl */ `
          attribute vec4 spot;
          varying vec2 vToEdge;
          varying vec2 vSize;
          void main() {
            float reach = max(spot.z * 1.5 + 0.12, spot.w * ${LAMP_REACH.toFixed(1)});
            vToEdge = position.xy * reach;
            vSize = spot.zw;
            gl_Position = vec4((spot.xy + vToEdge) / ${(GARDEN_SIZE / 2).toFixed(1)}, 0.0, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          varying vec2 vToEdge;
          varying vec2 vSize;
          void main() {
            float away = length(vToEdge);
            float shade = 1.0 - smoothstep(vSize.x * 0.6, vSize.x * 1.5 + 0.12, away);
            float light = min(vSize.y, 1.0) * pow(max(1.0 - away / (vSize.y * ${LAMP_REACH.toFixed(1)} + 0.001), 0.0), 2.2);
            gl_FragColor = vec4(shade * step(0.01, vSize.x), light, 0.0, 1.0);
          }
        `,
        depthTest: false,
        depthWrite: false,
        transparent: true,
        blending: CustomBlending,
        blendSrc: OneFactor,
        blendDst: OneFactor,
      }),
    );
    mesh.frustumCulled = false;
    this.scene.add(mesh);
  }

  get texture() {
    return this.target.texture;
  }

  draw(spots: Spot[]) {
    if (this.spots.count < spots.length) {
      this.spots = new InstancedBufferAttribute(
        new Float32Array(spots.length * 2 * 4),
        4,
      );
      // Without this, three keeps drawing only as many as before.
      this.geometry.dispose();
      this.geometry.setAttribute("spot", this.spots);
    }
    spots.forEach(({ x, z, foot, lamp }, index) =>
      this.spots.setXYZW(index, x, z, foot, lamp),
    );
    this.spots.needsUpdate = true;
    this.geometry.instanceCount = spots.length;

    this.renderer.setClearColor(0x000000, 1);
    this.renderer.setRenderTarget(this.target);
    this.renderer.clear();
    if (spots.length > 0) this.renderer.render(this.scene, this.camera);
    this.renderer.setRenderTarget(null);
  }
}
