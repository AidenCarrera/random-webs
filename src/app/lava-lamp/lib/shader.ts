import { BLOB_COUNT } from "./wax";

/** The height the lamp is seen from, and how much nearer parts grow. */
export const EYE_LEVEL = 0.55;
export const PERSPECTIVE = 0.4;
/** How much slower light is in the liquid. */
export const REFRACTION = 1.36;

export const PROFILE_SIZE = 128;

export const VERTEX = `#version 300 es
void main() {
  // One triangle that reaches past the corners.
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4.0 - 1.0;
  gl_Position = vec4(corner, 0.0, 1.0);
}`;

/** Everything is measured in lamp heights, from the middle of its foot. */
export const FRAGMENT = `#version 300 es
precision highp float;

uniform vec2 origin;
uniform float scale;
uniform vec2 pivot;
uniform float tilt;
uniform float profile[${PROFILE_SIZE}];
uniform vec2 glass;
uniform float height;
uniform vec4 blobs[${BLOB_COUNT}];
uniform vec3 wax;
uniform vec3 liquid;
uniform float power;

out vec4 color;

const float EYE_LEVEL = ${EYE_LEVEL};
const float PERSPECTIVE = ${PERSPECTIVE};
const float TABLE_EDGE = 0.085;
const float MELD = 0.011;

float radiusAt(float y) {
  float place = clamp(y / height, 0.0, 1.0) * float(${PROFILE_SIZE - 1});
  int index = min(int(place), ${PROFILE_SIZE - 2});
  return mix(profile[index], profile[index + 1], place - float(index));
}

// Distance to the wax, with blobs melting together where they meet.
float waxDistance(vec3 p) {
  float pool = p.y - glass.x - 0.022;
  float total = exp(-pool / MELD);
  for (int i = 0; i < ${BLOB_COUNT}; i++) {
    total += exp((blobs[i].w - distance(p, blobs[i].xyz)) / MELD);
  }
  return -MELD * log(total);
}

vec3 waxNormal(vec3 p) {
  vec2 e = vec2(0.003, 0.0);
  float d = waxDistance(p);
  return normalize(vec3(
    waxDistance(p + e.xyy) - d,
    waxDistance(p + e.yxy) - d,
    waxDistance(p + e.yyx) - d
  ));
}

// Two tall soft lights somewhere in the room, for things to reflect.
float roomLights(vec3 direction) {
  vec2 away = (direction.x + vec2(0.62, -0.8)) / vec2(0.13, 0.07);
  float left = exp(-away.x * away.x);
  float right = exp(-away.y * away.y);
  float fade = smoothstep(-0.9, 0.1, direction.y);
  return (left + right * 0.45) * fade;
}

// The bulb is under the glass, so light thins out toward the top.
float bulbLight(float y) {
  float level = (y - glass.x) / (glass.y - glass.x);
  return 0.42 + 1.5 * exp(-level * 2.2);
}

vec3 glowColor() {
  return mix(liquid, wax, 0.6);
}

vec3 paintRoom(vec2 p) {
  float along = clamp(p.y, glass.x, glass.y);
  float away = length(p - vec2(0.0, along)) / 0.3;
  float glow = pow(1.0 + away * away, -1.5);
  vec3 wall = vec3(0.0055, 0.005, 0.0065) + glowColor() * glow * 0.15 * power;

  // The table catches light from above, and the lamp's foot shades it.
  float reach = length(p * vec2(1.0, 2.6)) / 0.55;
  float sheen = exp(-reach * reach) * smoothstep(0.1, 0.32, length(p * vec2(1.0, 3.2)));
  vec3 table = vec3(0.004, 0.0035, 0.004) + glowColor() * (sheen * 0.13 + glow * 0.05) * power;
  float onTable = smoothstep(TABLE_EDGE + 0.004, TABLE_EDGE - 0.004, p.y);
  return mix(wall, table, onTable);
}

vec3 paintMetal(vec3 normal, float y) {
  vec3 bounce = reflect(vec3(0.0, 0.0, -1.0), normal);
  float light = 0.01 + 0.03 * smoothstep(-0.4, 0.9, bounce.y);
  light += roomLights(bounce) * (0.12 + 0.1 * power);
  vec3 metal = vec3(0.92, 0.94, 1.0) * light;

  bool isBase = y < glass.x;
  float gap = isBase ? glass.x - y : y - glass.y;
  float facing = isBase ? normal.y : -normal.y;
  float spill = exp(-gap * (isBase ? 5.0 : 9.0)) * max(0.0, 0.35 + facing);
  metal += glowColor() * spill * 0.6 * power;
  // The sides mirror the lit wall behind the lamp.
  metal += glowColor() * pow(max(0.0, 1.0 - normal.z), 2.5) * 0.16 * power;
  // A thin shadow where the metal meets the glass.
  return metal * smoothstep(0.0, 0.006, gap + 0.002);
}

vec3 paintGlass(vec3 entry, vec3 normal, vec3 behind) {
  // The full bottle bends light like a lens.
  vec3 ray = refract(vec3(0.0, 0.0, -1.0), normal, ${1 / REFRACTION});
  float across = max(dot(ray.xz, ray.xz), 0.0001);
  float depth = max(0.0, -2.0 * dot(entry.xz, ray.xz) / across);

  float travelled = 0.0;
  float nearest = 1.0;
  vec3 p = entry;
  for (int i = 0; i < 28 && travelled < depth; i++) {
    p = entry + ray * travelled;
    float gap = waxDistance(p);
    nearest = gap < 0.0006 ? 0.0 : min(nearest, gap);
    if (nearest == 0.0) break;
    travelled += max(gap * 0.9, 0.0015);
  }

  float light = bulbLight(entry.y) * power;
  float murk = 1.0 - exp(-depth * 7.0);
  vec3 fluid = mix(behind, liquid * light * 0.85, murk);
  float level = (entry.y - glass.x) / (glass.y - glass.x);
  fluid += mix(liquid, wax, 0.35) * exp(-level * 7.0) * 0.55 * power * murk;
  fluid += liquid * 0.035;

  float cover = clamp(1.0 - nearest * scale * 0.7, 0.0, 1.0);
  if (cover > 0.0) {
    vec3 n = waxNormal(p);
    // Thin parts let the most light through.
    float thickness = clamp(-waxDistance(p + ray * 0.045) / 0.035, 0.0, 1.0);
    float below = 0.5 - 0.5 * n.y;
    float shine = bulbLight(p.y) * power;
    float body = 0.45 + 0.85 * below + 0.35 * (1.0 - thickness);
    vec3 lit = wax * body * shine;
    lit += mix(wax, vec3(1.0), 0.35) * pow(below, 3.0) * shine * 0.55;
    lit += mix(wax, liquid, 0.5) * pow(max(0.0, 1.0 - abs(n.z)), 3.0) * 0.25 * shine;
    lit += wax * (0.012 + 0.03 * (0.5 + 0.5 * n.y));
    float haze = 1.0 - exp(-travelled * 2.2);
    fluid = mix(fluid, mix(lit, fluid, haze), cover);
  }

  float edge = pow(max(0.0, 1.0 - normal.z), 3.0);
  fluid *= 1.0 - edge * 0.55;
  vec3 bounce = reflect(vec3(0.0, 0.0, -1.0), normal);
  return fluid + vec3(0.9, 0.95, 1.0) * roomLights(bounce) * (0.05 + edge * 0.2);
}

void main() {
  vec2 p = (gl_FragCoord.xy - origin) / scale;
  vec3 room = paintRoom(p);

  float c = cos(tilt);
  float s = sin(tilt);
  vec2 q = mat2(c, s, -s, c) * (p - pivot) + pivot;

  // Nearer parts of the lamp look bigger, which rounds its edges off.
  float y = q.y;
  float radius = 0.0;
  float z = 0.0;
  for (int i = 0; i < 4; i++) {
    radius = radiusAt(y);
    z = sqrt(max(0.0, radius * radius - q.x * q.x));
    y = EYE_LEVEL + (q.y - EYE_LEVEL) * (1.0 - z * PERSPECTIVE);
  }

  float inside = min(min(radius - abs(q.x), y), height - y);
  float cover = clamp(inside * scale + 0.5, 0.0, 1.0);
  vec3 total = room;
  if (cover > 0.0) {
    float slope = (radiusAt(y + 0.006) - radiusAt(y - 0.006)) / 0.012;
    vec3 normal = normalize(vec3(q.x / radius, -clamp(slope, -2.5, 2.5), z / radius));
    bool isGlass = y > glass.x && y < glass.y;
    vec3 lamp = isGlass
      ? paintGlass(vec3(q.x, y, z), normal, room)
      : paintMetal(normal, y);
    total = mix(room, lamp, cover);
  }

  total = 1.0 - exp(-total * 1.7);
  total = pow(total, vec3(1.0 / 2.2));
  // Dark gradients show steps without a little noise.
  float noise = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  color = vec4(total + (noise - 0.5) / 255.0, 1.0);
}`;
