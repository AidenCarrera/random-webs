import {
  DataTexture,
  DirectionalLight,
  HemisphereLight,
  MathUtils,
  Mesh,
  PerspectiveCamera,
  Scene,
  Vector2,
  type WebGLRenderer,
} from "three";

import { createAir } from "./air";
import type { ItemKind } from "./items";
import { createItemMaterial } from "./material";
import { getModel } from "./models";
import { PIPE_LEAN, PIPE_SPOT } from "./poses";
import { createNoise } from "./textures";

const SIZE = 168;

const createPixel = (color: number[]) => {
  const texture = new DataTexture(new Uint8Array(color), 1, 1);
  texture.needsUpdate = true;
  return texture;
};

/** Little pictures of the models, for the shelf. */
export class Portraits {
  private scene = new Scene();
  private camera = new PerspectiveCamera(20, 1, 0.1, 50);
  private mesh: Mesh;
  /** Part of the bamboo fountain. */
  private pipe: Mesh;
  private pictures = new Map<ItemKind, string>();

  constructor(private renderer: WebGLRenderer) {
    const air = createAir({
      noise: createNoise(),
      shade: createPixel([255, 255, 255, 255]),
      halo: createPixel([0, 0, 0, 255]),
    });
    this.mesh = new Mesh(undefined, createItemMaterial(air));
    this.pipe = new Mesh(getModel("pipe"), this.mesh.material);
    this.pipe.position.copy(PIPE_SPOT);
    this.pipe.rotation.z = PIPE_LEAN;
    this.mesh.add(this.pipe);
    const sun = new DirectionalLight("#fff0d8", 3.4);
    sun.position.set(-2, 4, 3);
    this.scene.add(
      this.mesh,
      sun,
      new HemisphereLight("#dfe8f2", "#c8b896", 2),
    );
  }

  get(kind: ItemKind) {
    const picture = this.pictures.get(kind) ?? this.draw(kind);
    this.pictures.set(kind, picture);
    return picture;
  }

  private draw(kind: ItemKind) {
    const { renderer } = this;
    const model = getModel(kind);
    const { center, radius } = model.boundingSphere!;
    this.mesh.geometry = model;
    this.mesh.rotation.y = 0.5;
    this.pipe.visible = kind === "fountain";
    this.camera.position
      .set(0, 0.42, 1)
      .setLength(
        (radius * 0.96) / Math.sin(MathUtils.degToRad(this.camera.fov / 2)),
      )
      .add(center);
    this.camera.lookAt(center);

    const size = renderer.getSize(new Vector2());
    const ratio = renderer.getPixelRatio();
    renderer.setPixelRatio(1);
    renderer.setSize(SIZE, SIZE, false);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(this.scene, this.camera);
    const picture = renderer.domElement.toDataURL();
    renderer.setPixelRatio(ratio);
    renderer.setSize(size.x, size.y, false);
    return picture;
  }
}
