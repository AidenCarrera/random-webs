import {
  HalfFloatType,
  Matrix4,
  PerspectiveCamera,
  Vector3,
  WebGLRenderTarget,
  type Scene,
  type WebGLRenderer,
} from "three";

/** From -1 to 1 on the screen, to 0 to 1 on a texture. */
const TO_TEXTURE = new Matrix4()
  .makeScale(0.5, 0.5, 0.5)
  .setPosition(0.5, 0.5, 0.5);

/** What the water reflects: the garden as seen from below the ground. */
export class Mirror {
  private target = new WebGLRenderTarget(2, 2, { type: HalfFloatType });
  private camera = new PerspectiveCamera();

  constructor(private renderer: WebGLRenderer) {}

  get texture() {
    return this.target.texture;
  }

  resize(width: number, height: number) {
    this.target.setSize(Math.ceil(width / 2), Math.ceil(height / 2));
  }

  /** Fills in the matrix that finds a place's reflection in the texture. */
  draw(
    scene: Scene,
    viewer: PerspectiveCamera,
    target: Vector3,
    matrix: Matrix4,
  ) {
    const { camera, renderer } = this;
    camera.position.copy(viewer.position).setY(-viewer.position.y);
    camera.up.set(0, -1, 0);
    camera.lookAt(target);
    camera.updateMatrixWorld();
    camera.projectionMatrix.copy(viewer.projectionMatrix);
    matrix
      .copy(TO_TEXTURE)
      .multiply(camera.projectionMatrix)
      .multiply(camera.matrixWorldInverse);

    renderer.setRenderTarget(this.target);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
  }
}
