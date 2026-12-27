import {
  Color,
  MathUtils,
  PerspectiveCamera,
  Scene,
  Vector3,
  type WebGLRenderer,
} from "three";

import type { Surfaces } from "./surfaces";
import type { Outfit } from "./system";
import { World } from "./world";

/** To the lower right of the star, so its light comes from the upper left. */
const PLACE = new Vector3(52, -38, -76);
/** The width of the picture, in planet sizes. */
const MARGIN = 1.2;
const RING_MARGIN = 2.4;

/** Draws planets onto small canvases, in a corner of the big one. */
export class Portraits {
  private waiting = new Map<HTMLCanvasElement, Outfit>();
  private model = new World(new Color("#fff"), { value: 0.1 });
  private scene = new Scene();
  private camera = new PerspectiveCamera(20, 1, 0.1, 50);

  constructor(
    private renderer: WebGLRenderer,
    private surfaces: Surfaces,
  ) {
    this.model.group.position.copy(PLACE);
    this.scene.add(this.model.group);
  }

  add(canvas: HTMLCanvasElement, outfit: Outfit) {
    this.waiting.set(canvas, outfit);
  }

  cancel(canvas: HTMLCanvasElement) {
    this.waiting.delete(canvas);
  }

  /** Has to run right before the scene gets drawn over it. */
  draw() {
    for (const [canvas, outfit] of this.waiting) {
      if (!this.model.show(outfit, this.surfaces)) continue;
      this.waiting.delete(canvas);
      this.drawOne(canvas, outfit);
    }
  }

  private drawOne(canvas: HTMLCanvasElement, { hasRings }: Outfit) {
    const { renderer, camera } = this;
    const slope = Math.tan(MathUtils.degToRad(camera.fov / 2));
    camera.position.copy(PLACE);
    camera.position.z += (hasRings ? RING_MARGIN : MARGIN) / slope;
    camera.position.y += 1.4;
    camera.lookAt(PLACE);

    const { width: size } = canvas;
    const pixels = size / renderer.getPixelRatio();
    renderer.setViewport(0, 0, pixels, pixels);
    renderer.setScissor(0, 0, pixels, pixels);
    renderer.setScissorTest(true);
    renderer.clear();
    renderer.render(this.scene, camera);
    renderer.setScissorTest(false);

    const { domElement: source } = renderer;
    const context = canvas.getContext("2d")!;
    context.clearRect(0, 0, size, size);
    const top = source.height - size;
    context.drawImage(source, 0, top, size, size, 0, 0, size, size);
  }

  dispose() {
    this.model.dispose();
  }
}
