import {
  AdditiveBlending,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Group,
  LinearFilter,
  Mesh,
  Points,
  RepeatWrapping,
  ShaderMaterial,
  SphereGeometry,
  SRGBColorSpace,
  TextureLoader,
} from "three";

import {
  DOT_FRAGMENT,
  SKY_FRAGMENT,
  SKY_VERTEX,
  STARS_VERTEX,
} from "./shaders/scenery";

const STAR_BYTES = 8;

/** The real night sky, with the plane of Earth's orbit lying flat. */
export class Sky {
  readonly group = new Group();
  // The full map takes 128 MB of graphics memory, too much for some phones.
  readonly map = new TextureLoader().load(
    window.matchMedia("(pointer: coarse)").matches
      ? "/solar-system/milky-way-small.webp"
      : "/solar-system/milky-way.webp",
  );
  private stars: Points<BufferGeometry, ShaderMaterial>;

  constructor() {
    this.map.colorSpace = SRGBColorSpace;
    this.map.wrapS = RepeatWrapping;
    // Smaller versions of the map would leave a seam at its edges.
    this.map.generateMipmaps = false;
    this.map.minFilter = LinearFilter;

    const milkyWay = new Mesh(
      new SphereGeometry(1, 32, 16),
      new ShaderMaterial({
        vertexShader: SKY_VERTEX,
        fragmentShader: SKY_FRAGMENT,
        uniforms: { map: { value: this.map } },
        side: BackSide,
        depthWrite: false,
        depthTest: false,
      }),
    );
    milkyWay.renderOrder = -3;

    this.stars = new Points(
      new BufferGeometry(),
      new ShaderMaterial({
        vertexShader: STARS_VERTEX,
        fragmentShader: DOT_FRAGMENT,
        uniforms: { pixels: { value: 1 }, bend: { value: 0 } },
        blending: AdditiveBlending,
        depthWrite: false,
        transparent: true,
      }),
    );
    this.stars.renderOrder = -1;
    this.stars.visible = false;

    this.group.add(milkyWay, this.stars);
    milkyWay.frustumCulled = false;
    this.stars.frustumCulled = false;
    void this.loadStars();
  }

  /** Each star is 3 numbers for its direction, its magnitude, and its color. */
  private async loadStars() {
    const response = await fetch("/solar-system/stars.bin");
    if (!response.ok) return;
    const data = new DataView(await response.arrayBuffer());
    const count = data.byteLength / STAR_BYTES;
    const positions = new Float32Array(count * 3);
    const magnitudes = new Float32Array(count);
    const warmths = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const at = i * STAR_BYTES;
      for (let axis = 0; axis < 3; axis++) {
        positions[i * 3 + axis] = data.getInt16(at + axis * 2, true) / 32767;
      }
      magnitudes[i] = (data.getUint8(at + 6) / 255) * 8 - 1.5;
      warmths[i] = (data.getUint8(at + 7) / 255) * 2.4 - 0.4;
    }
    const { geometry } = this.stars;
    geometry.setAttribute("position", new BufferAttribute(positions, 3));
    geometry.setAttribute("magnitude", new BufferAttribute(magnitudes, 1));
    geometry.setAttribute("warmth", new BufferAttribute(warmths, 1));
    this.stars.visible = true;
  }

  /** Bend is how far a black hole pushes light, in radians. */
  prepare(pixels: number, bend: number) {
    const { uniforms } = this.stars.material;
    uniforms.pixels.value = pixels;
    uniforms.bend.value = bend;
  }
}
