import {
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  PlaneGeometry,
  RepeatWrapping,
  Scene,
  Camera,
  ShaderMaterial,
  SRGBColorSpace,
  TextureLoader,
  WebGLRenderTarget,
  type Texture,
  type WebGLRenderer,
} from "three";

import { LOOKS, type LookName } from "./looks";
import { PAINT_FRAGMENT } from "./shaders/planet";

const PAINT_WIDTH = 1024;
const MAX_PAINTED = 40;

const FLAT_VERTEX = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

/** The maps that planets are wrapped in, loaded or painted when first used. */
export class Surfaces {
  private loader = new TextureLoader();
  private images = new Map<string, { texture: Texture; isReady: boolean }>();
  private painted = new Map<string, WebGLRenderTarget>();
  private canvas = new Scene();
  private brush = new ShaderMaterial({
    vertexShader: FLAT_VERTEX,
    fragmentShader: PAINT_FRAGMENT,
    uniforms: { painter: { value: 0 }, seed: { value: 0 } },
  });

  constructor(private renderer: WebGLRenderer) {
    // Images come back by themselves, but paintings have to be redone.
    renderer.domElement.addEventListener("webglcontextrestored", () =>
      this.painted.clear(),
    );
    this.canvas.add(new Mesh(new PlaneGeometry(2, 2), this.brush));
  }

  /** A map for a planet, or null while its image is still loading. */
  get(look: LookName, seed: number): Texture | null {
    const { image, painter } = LOOKS[look];
    if (image) return this.getImage(image);
    return this.getPainting(painter!, seed);
  }

  getImage(name: string, extension = "webp") {
    let image = this.images.get(name);
    if (!image) {
      const finish = () => {
        added.isReady = true;
      };
      const added = {
        texture: this.loader.load(
          `/solar-system/${name}.${extension}`,
          finish,
          undefined,
          // A plain planet is better than one that never shows up.
          finish,
        ),
        isReady: false,
      };
      added.texture.colorSpace = SRGBColorSpace;
      added.texture.wrapS = RepeatWrapping;
      added.texture.anisotropy = 8;
      this.images.set(name, added);
      image = added;
    }
    return image.isReady ? image.texture : null;
  }

  private getPainting(painter: number, seed: number) {
    const key = `${painter}-${seed}`;
    const target = this.painted.get(key) ?? this.paint(painter, seed);
    // Moves it to the end, so the ones in use never get cleared.
    this.painted.delete(key);
    this.painted.set(key, target);
    if (this.painted.size > MAX_PAINTED) {
      const [oldestKey, oldest] = this.painted.entries().next().value!;
      oldest.dispose();
      this.painted.delete(oldestKey);
    }
    return target.texture;
  }

  private paint(painter: number, seed: number) {
    const target = new WebGLRenderTarget(PAINT_WIDTH, PAINT_WIDTH / 2, {
      colorSpace: SRGBColorSpace,
      wrapS: RepeatWrapping,
      minFilter: LinearMipmapLinearFilter,
      magFilter: LinearFilter,
      generateMipmaps: true,
      anisotropy: 8,
      depthBuffer: false,
    });
    this.brush.uniforms.painter.value = painter;
    this.brush.uniforms.seed.value = seed;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.canvas, new Camera());
    this.renderer.setRenderTarget(null);
    return target;
  }

  dispose() {
    for (const { texture } of this.images.values()) texture.dispose();
    for (const target of this.painted.values()) target.dispose();
  }
}
