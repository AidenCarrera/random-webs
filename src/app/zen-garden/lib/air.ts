import { Color, Texture, Vector3, type IUniform } from "three";

import { GARDEN_SIZE } from "./garden";

/** What the light and weather are doing right now, shared by every shader. */
export type Air = {
  uTime: IUniform<number>;
  uSnow: IUniform<number>;
  uRain: IUniform<number>;
  /** How bright the lamps are, from 0 to 1. */
  uLamps: IUniform<number>;
  uSun: IUniform<Vector3>;
  uSky: IUniform<Color>;
  uNoise: IUniform<Texture>;
  /** The shadow of the branches overhead. */
  uShade: IUniform<Texture>;
  /** Red darkens the ground under things. Green is lamp light. */
  uHalo: IUniform<Texture>;
};

export const createAir = (
  textures: Record<"noise" | "shade" | "halo", Texture>,
): Air => ({
  uTime: { value: 0 },
  uSnow: { value: 0 },
  uRain: { value: 0 },
  uLamps: { value: 0 },
  uSun: { value: new Vector3(0, 1, 0) },
  uSky: { value: new Color() },
  uNoise: { value: textures.noise },
  uShade: { value: textures.shade },
  uHalo: { value: textures.halo },
});

export const AIR_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uSnow;
  uniform float uRain;
  uniform float uLamps;
  uniform vec3 uSun;
  uniform vec3 uSky;
  uniform sampler2D uNoise;
  uniform sampler2D uShade;
  uniform sampler2D uHalo;
  varying vec3 vWorld;

  const vec3 LAMP_COLOR = vec3(1.0, 0.52, 0.18);

  vec2 toField(vec2 place) {
    return place / ${GARDEN_SIZE.toFixed(1)} + 0.5;
  }

  float softNoise(vec2 place) {
    vec2 cell = floor(place);
    vec2 part = place - cell;
    part = part * part * (3.0 - 2.0 * part);
    return texture2D(uNoise, (cell + part + 0.5) / 256.0).r;
  }

  /** Sunlight that made it through the branches overhead. */
  float getSunlight(vec3 world) {
    vec2 place = world.xz + uSun.xz / max(uSun.y, 0.25) * (6.0 - world.y);
    vec2 sway = vec2(sin(uTime * 0.41), cos(uTime * 0.33)) * 0.16
      + vec2(sin(uTime * 0.9 + place.y * 0.5), cos(uTime * 1.1 + place.x * 0.5)) * 0.05;
    float leaves = texture2D(uShade, (place + sway) / 21.0, 1.0).r;
    // Some parts of the garden are more open than others.
    float open = smoothstep(0.4, 0.62, softNoise(place * 0.13 + 40.5));
    return mix(0.62, 1.0, max(leaves, open));
  }
`;
