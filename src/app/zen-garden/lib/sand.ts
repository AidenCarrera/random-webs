import {
  Camera,
  Color,
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  PlaneGeometry,
  RedFormat,
  Scene,
  ShaderMaterial,
  WebGLRenderTarget,
  type WebGLRenderer,
} from "three";
import { CopyShader } from "three/addons/shaders/CopyShader.js";

import type { Mark } from "./garden";
import { createMarkMeshes } from "./marks";

const RING_SECONDS = 1.6;

const createTarget = (size: number) =>
  new WebGLRenderTarget(size, size, {
    format: RedFormat,
    type: HalfFloatType,
    minFilter: LinearMipmapLinearFilter,
    magFilter: LinearFilter,
    generateMipmaps: true,
    depthBuffer: false,
  });

/** A texture of all marks, where the last one can change without redrawing the rest. */
class Layer {
  private settled: WebGLRenderTarget;
  private current: WebGLRenderTarget;
  private scene = new Scene();
  private camera = new Camera();
  private copy: Mesh<PlaneGeometry, ShaderMaterial>;
  private empty: Color;

  constructor(
    private renderer: WebGLRenderer,
    size: number,
    empty: number,
  ) {
    this.empty = new Color(empty, empty, empty);
    this.settled = createTarget(size);
    this.current = createTarget(size);
    this.copy = new Mesh(
      new PlaneGeometry(2, 2),
      new ShaderMaterial({
        ...CopyShader,
        uniforms: {
          tDiffuse: { value: this.settled.texture },
          opacity: { value: 1 },
        },
        depthTest: false,
        depthWrite: false,
      }),
    );
  }

  get texture() {
    return this.current.texture;
  }

  clear() {
    // In this order, or three takes it for a color on the screen.
    this.renderer.setRenderTarget(this.settled);
    this.renderer.setClearColor(this.empty, 1);
    this.renderer.clear();
    this.renderer.setRenderTarget(null);
  }

  settle(meshes: Mesh[]) {
    if (meshes.length > 0) this.draw(this.settled, meshes);
  }

  finish(last: Mesh | undefined) {
    this.draw(this.current, last ? [this.copy, last] : [this.copy]);
  }

  private draw(target: WebGLRenderTarget, meshes: Mesh[]) {
    meshes.forEach((mesh, order) => {
      mesh.renderOrder = order;
      mesh.frustumCulled = false;
    });
    this.scene.add(...meshes);
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.scene, this.camera);
    this.renderer.setRenderTarget(null);
    this.scene.clear();
  }
}

/** The shape of the sand and where the water is, as textures. */
export class Sand {
  private shape: Layer;
  private water: Layer;
  private marks: Mark[] = [];
  /** How many marks the settled textures hold. */
  private settled = 0;
  /** How much of the last ring has been raked. */
  private ringPart = 1;

  constructor(renderer: WebGLRenderer, size: number) {
    this.shape = new Layer(renderer, size, 0.5);
    this.water = new Layer(renderer, size / 2, 0);
    this.draw(0);
  }

  get textures() {
    return { shape: this.shape.texture, water: this.water.texture };
  }

  show(marks: Mark[]) {
    if (marks === this.marks) return;
    const isNew = marks.length === this.marks.length + 1;
    this.ringPart = isNew && marks.at(-1)?.kind === "ring" ? 0 : 1;
    const canContinue =
      this.settled < Math.max(marks.length, 1) &&
      this.marks
        .slice(0, this.settled)
        .every((mark, index) => mark === marks[index]);
    this.marks = marks;
    this.draw(canContinue ? this.settled : 0);
  }

  /** Rings rake themselves, once around. */
  update(seconds: number) {
    if (this.ringPart >= 1) return;
    this.ringPart = Math.min(1, this.ringPart + seconds / RING_SECONDS);
    this.draw(this.settled);
  }

  redraw() {
    this.draw(0);
  }

  private draw(from: number) {
    if (from === 0) {
      this.shape.clear();
      this.water.clear();
    }
    this.settled = Math.max(this.marks.length - 1, 0);
    const added = this.marks
      .slice(from, this.settled)
      .map((mark) => createMarkMeshes(mark));
    this.shape.settle(added.flatMap(({ sand }) => sand ?? []));
    this.water.settle(added.flatMap(({ water }) => water ?? []));

    const lastMark = this.marks.at(-1);
    const part = 1 - (1 - this.ringPart) ** 2;
    const last = lastMark ? createMarkMeshes(lastMark, part) : {};
    this.shape.finish(last.sand);
    this.water.finish(last.water);

    for (const { sand, water } of [...added, last]) {
      sand?.geometry.dispose();
      water?.geometry.dispose();
    }
  }
}
