import {
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  type Texture,
} from "three";

import type { Air } from "./air";
import { SHORE } from "./garden";
import { addAir } from "./material";

/** Past the garden the sand just goes on, so the edge never shows. */
const GROUND_SIZE = 160;

const GROUND_SHADER = /* glsl */ `
  uniform sampler2D uShape;
  uniform sampler2D uPond;
  uniform sampler2D uMirror;
  uniform mat4 uMirrorMatrix;

  const float WATERLINE = ${(1 - SHORE).toFixed(2)};

  /** 0 on dry sand, and up to 1 in the middle of a pond. */
  float getPond(vec2 place) {
    float pond = texture2D(uPond, toField(place)).r;
    // Water never leaves a perfectly even edge.
    float uneven = (softNoise(place * 2.2) - 0.5) * 0.13 + (softNoise(place * 9.0) - 0.5) * 0.05;
    return pond + uneven * smoothstep(0.0, 0.2, pond);
  }

  /** From 0 in a groove to 1 on a ridge. No hand pulls a perfectly straight line. */
  float getRaked(vec2 place) {
    vec2 wobble = vec2(softNoise(place * 1.6), softNoise(place * 1.6 + 71.0)) - 0.5;
    return texture2D(uShape, toField(place + wobble * 0.045)).r;
  }

  float getHeight(vec2 place) {
    float pond = getPond(place);
    return (getRaked(place) - 0.5) * 0.062 * (1.0 - smoothstep(0.02, WATERLINE - 0.04, pond))
      - 0.3 * smoothstep(0.03, 0.75, pond);
  }

  vec3 getSandNormal(vec2 place, float reach) {
    vec2 across = vec2(reach, 0.0);
    return normalize(vec3(
      getHeight(place - across.xy) - getHeight(place + across.xy),
      2.0 * reach,
      getHeight(place - across.yx) - getHeight(place + across.yx)
    ));
  }

  /** Slopes of rings that raindrops leave on the water. */
  vec2 getRainRings(vec2 place) {
    vec2 slope = vec2(0.0);
    for (int layer = 0; layer < 2; layer++) {
      vec2 scaled = place * 1.7 + float(layer) * 7.3;
      vec2 cell = floor(scaled);
      vec4 chance = texture2D(uNoise, (cell + 0.5) / 256.0);
      float age = fract(uTime * (0.55 + chance.b * 0.3) + chance.a);
      vec2 toDrop = scaled - cell - (0.3 + 0.4 * chance.rg);
      float reach = length(toDrop);
      float ring = sin((reach - age * 0.45) * 55.0) * smoothstep(0.09, 0.0, abs(reach - age * 0.45));
      slope += toDrop / max(reach, 0.01) * ring * (1.0 - age);
    }
    return slope;
  }

  vec2 getWaterSlope(vec2 place) {
    vec2 drift = vec2(uTime * 0.5, uTime * 0.32);
    vec2 shift = drift.yx * 1.5;
    vec2 slope = vec2(
      softNoise(place * 1.9 + drift) + softNoise(place * 4.1 - shift),
      softNoise(place * 1.9 + drift + 31.0) + softNoise(place * 4.1 - shift + 57.0)
    ) - 1.0;
    vec2 glitter = vec2(
      softNoise(place * 13.0 + shift),
      softNoise(place * 13.0 + shift + 19.0)
    ) - 0.5;
    slope += glitter * 0.6;
    return slope * 0.1 + getRainRings(place) * uRain * 0.35;
  }

  /** Bright lines of light on the floor of the pond. */
  float getCaustics(vec2 place) {
    vec2 drift = vec2(uTime * 0.45, -uTime * 0.3);
    float first = softNoise(place * 5.5 + drift);
    float second = softNoise(place.yx * 6.3 - drift);
    return pow(1.0 - abs(first + second - 1.0), 9.0);
  }
`;

type GroundTextures = Record<"shape" | "water" | "mirror", Texture>;

/** The sand and the water, all on one flat plane. */
export class Ground extends Mesh<PlaneGeometry, MeshStandardMaterial> {
  readonly mirrorMatrix = new Matrix4();

  constructor(air: Air, textures: GroundTextures) {
    super(
      new PlaneGeometry(GROUND_SIZE, GROUND_SIZE).rotateX(-Math.PI / 2),
      new MeshStandardMaterial({ roughness: 1 }),
    );
    this.receiveShadow = true;
    const uniforms = {
      uShape: { value: textures.shape },
      uPond: { value: textures.water },
      uMirror: { value: textures.mirror },
      uMirrorMatrix: { value: this.mirrorMatrix },
    };

    this.material.onBeforeCompile = (shader) => {
      addAir(shader, air);
      Object.assign(shader.uniforms, uniforms);
      shader.fragmentShader = shader.fragmentShader
        .replace("void main() {", `${GROUND_SHADER}\nvoid main() {`)
        .replace(
          "#include <map_fragment>",
          /* glsl */ `
          vec2 place = vWorld.xz;
          float blur = max(fwidth(place.x), fwidth(place.y));
          float pond = getPond(place);
          float shoreBlur = max(fwidth(pond), 0.004);
          float water = smoothstep(WATERLINE - shoreBlur, WATERLINE + shoreBlur, pond);
          float depth = clamp((pond - WATERLINE) / (1.0 - WATERLINE), 0.0, 1.0);
          vec2 halo = texture2D(uHalo, toField(place)).rg;

          vec4 fine = texture2D(uNoise, place * 0.23);
          vec4 coarse = texture2D(uNoise, place * 0.11);
          float grain = (fine.r + coarse.g) * 0.5;
          float patches = softNoise(place * 1.3);
          vec3 sand = diffuseColor.rgb * (0.74 + 0.5 * grain + 0.08 * patches);
          sand *= 1.0 - 0.35 * smoothstep(0.86, 0.95, coarse.b);
          float raked = getRaked(place);
          sand *= mix(0.86, 1.04, smoothstep(0.0, 0.7, raked));

          float snow = uSnow * smoothstep(0.0, 0.35, uSnow * 1.15 - (1.0 - raked) * 0.35 - patches * 0.35);
          sand = mix(sand, vec3(0.88, 0.91, 0.96), snow * 0.92);
          sand *= 1.0 - 0.3 * uRain;
          // Sand drinks water a little past the shore.
          sand *= mix(0.55, 1.0, smoothstep(WATERLINE + 0.02, WATERLINE - 0.2, pond));

          vec2 waterSlope = getWaterSlope(place);
          vec3 floorColor = sand * (0.75 + 0.9 * getCaustics(place + waterSlope) * (1.0 - depth));
          vec3 deepColor = vec3(0.012, 0.075, 0.065);
          vec3 pondColor = mix(floorColor * vec3(0.72, 0.95, 0.88), deepColor, 1.0 - exp(-depth * 3.6));
          diffuseColor.rgb = mix(sand, pondColor, water) * (1.0 - 0.62 * halo.r * (1.0 - water * 0.6));`,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          "float roughnessFactor = mix(mix(1.0, 0.55, uRain), 0.2, water);",
        )
        .replace(
          "#include <normal_fragment_maps>",
          /* glsl */ `
          vec3 sandNormal = getSandNormal(place, max(0.012, blur * 0.75));
          vec2 bumps = texture2D(uNoise, place * 0.27).ba - 0.5;
          sandNormal.xz += bumps * 0.6;
          vec3 waterNormal = vec3(waterSlope.x, 1.0, waterSlope.y);
          vec3 worldNormal = normalize(mix(sandNormal, waterNormal, water));
          normal = normalize((viewMatrix * vec4(worldNormal, 0.0)).xyz);`,
        )
        .replace(
          "#include <lights_fragment_end>",
          /* glsl */ `#include <lights_fragment_end>
          // A low sun would turn the whole pond white.
          reflectedLight.directSpecular *= mix(1.0, 0.15, water);`,
        )
        .replace(
          "#include <emissivemap_fragment>",
          /* glsl */ `
          totalEmissiveRadiance += diffuseColor.rgb * LAMP_COLOR * halo.g * uLamps * 1.7
            * (0.75 + 0.5 * raked);

          vec3 toViewer = normalize(cameraPosition - vWorld);
          float fresnel = 0.05 + 0.95 * pow(1.0 - max(dot(toViewer, normalize(waterNormal)), 0.0), 5.0);
          vec4 mirrorSpot = uMirrorMatrix * vec4(vWorld, 1.0);
          vec4 mirror = texture2D(uMirror, mirrorSpot.xy / mirrorSpot.w + waterSlope * 0.22);
          vec3 reflection = mix(uSky * 0.55, mirror.rgb, mirror.a);
          totalEmissiveRadiance += reflection * water * clamp(fresnel * 2.2 + 0.08, 0.0, 1.0);`,
        );
    };
  }

  get color() {
    return this.material.color;
  }
}
