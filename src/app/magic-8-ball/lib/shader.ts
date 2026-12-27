import { BALLS } from "./balls";
import { DIE_RADIUS, WINDOW_Z } from "./die";
import { ATLAS_COLUMNS, ATLAS_ROWS } from "./textures";
import type { Vec3 } from "./vectors";

/** Where the camera is. It looks at the middle of the big ball. */
export const EYE: Vec3 = [0, 1.9, 7.6];

const toFloat = (value: number) => value.toFixed(4);

export const VERTEX_SHADER = `#version 300 es
void main() {
  // One triangle that covers the whole canvas.
  vec2 corner = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(corner * 2.0 - 1.0, 0, 1);
}`;

/** Everything is measured in radiuses of the big ball. */
export const FRAGMENT_SHADER = `#version 300 es
precision highp float;

const int BALLS = ${BALLS.length};
const int SIDES = 20;
const vec3 EYE = vec3(${EYE.map(toFloat).join()});
const float BADGE = 0.47;
// The bottom of a ball is cut off flat for the window.
const float WINDOW = 0.55;
const float WINDOW_Z = ${toFloat(WINDOW_Z)};
const float RIM = 0.03;
const float DIE = ${toFloat(DIE_RADIUS)}; // From its middle to its sides.
const float DIE_SIDE = 0.4736; // From the middle of a side to its corners.
const float WATER = 0.75;

uniform vec2 center; // Where the big ball hangs, in pixels.
uniform float unit; // How many pixels its radius is.
uniform int samples;
uniform vec4 balls[BALLS]; // The middle and the radius.
uniform mat3 turns[BALLS]; // From a ball's own space to the room.
uniform vec3 paints[BALLS];
uniform vec3 dieColor;
uniform vec3 dye;
uniform float foam;
uniform float dieZ;
uniform mat3 dieTurn; // From the die's own space to the ball's.
uniform vec3 normals[SIDES];
uniform vec3 ups[SIDES];
uniform sampler2D numbers;
uniform sampler2D answers;
out vec4 color;

/** What the gloss reflects: a soft lamp above, and a faint glow behind. */
vec3 room(vec3 direction) {
  float light = 0.01;
  if (direction.y > 0.02) {
    vec2 fromLamp = direction.xz / direction.y - vec2(-0.42, 0.5);
    light += 2.6 * exp(-dot(fromLamp, fromLamp) * 4.0) + 0.5 * exp(-dot(fromLamp, fromLamp));
  }
  float behind = smoothstep(0.1, 0.9, -direction.z) * smoothstep(-0.35, 0.5, direction.y);
  return vec3(light + 0.3 * behind);
}

float fresnel(float facing) {
  return 0.04 + 0.96 * pow(1.0 - clamp(facing, 0.0, 1.0), 5.0);
}

float readAnswer(int side, vec2 position) {
  vec2 cell = vec2(side % ${ATLAS_COLUMNS}, side / ${ATLAS_COLUMNS});
  vec2 grid = vec2(${ATLAS_COLUMNS}, ${ATLAS_ROWS});
  // The picture has 256 pixels for every 1 on the die.
  float detail = log2(max(1.0, 256.0 / (DIE_SIDE * unit * 1.25)));
  vec2 inCell = clamp(vec2(position.x, -position.y) * 0.5 + 0.5, 0.0, 1.0);
  return textureLod(answers, (cell + inCell) / grid, detail).r;
}

/** Looks through the window, at a die floating in dark liquid. */
vec3 lookInside(vec3 start, vec3 direction) {
  vec3 ray = refract(direction, vec3(0, 0, -1), WATER);
  vec3 origin = (start - vec3(0, 0, dieZ)) * dieTurn;
  ray = ray * dieTurn;

  // The ray is in the die once it has passed every side that faces it.
  float enter = -1.0;
  float leave = 100.0;
  int side = 0;
  for (int i = 0; i < SIDES; i++) {
    float speed = dot(normals[i], ray);
    float distance = (DIE - dot(normals[i], origin)) / speed;
    if (speed > 0.0) leave = min(leave, distance);
    else if (distance > enter) {
      enter = distance;
      side = i;
    }
  }

  float travelled = 1.6;
  vec3 surface = vec3(0);
  if (enter > 0.0 && enter < leave) {
    travelled = enter;
    vec3 hit = origin + ray * enter;
    vec3 right = cross(ups[side], normals[side]);
    float letters = readAnswer(side, vec2(dot(hit, right), dot(hit, ups[side])) / DIE_SIDE);

    float toEdge = 1.0;
    for (int i = 0; i < SIDES; i++) {
      if (i != side) toEdge = min(toEdge, DIE - dot(hit, normals[i]));
    }
    float facing = -dot(normals[side], ray);
    // Sides at an angle stay dark, so only one answer can be read.
    float lit = smoothstep(0.55, 0.92, facing);
    float edge = 1.0 - smoothstep(0.004, 0.02, toEdge);
    surface = mix(dieColor, vec3(0.95, 0.97, 1.0), max(letters * lit, edge * 0.12));
    surface *= 0.12 + 0.88 * lit;
  }

  vec3 clear = exp(-dye * travelled * (1.0 + foam * 3.0));
  vec3 liquid = 0.03 * exp(-dye * 0.1) + foam * 0.05 * exp(-dye * 0.04);
  return surface * clear + liquid * (1.0 - clear);
}

/** Returns the distance to a ball or -1, and where it was hit in its own space. */
float reach(int index, vec3 origin, vec3 direction, out vec3 hit, out bool isFlat) {
  float radius = balls[index].w;
  vec3 start = (origin - balls[index].xyz) * turns[index] / radius;
  vec3 ray = direction * turns[index];
  hit = vec3(0);
  isFlat = false;
  float middle = -dot(start, ray);
  float inside = middle * middle - dot(start, start) + 1.0;
  if (inside < 0.0) return -1.0;
  float distance = middle - sqrt(inside);

  bool isBelowWindow = start.z < WINDOW_Z;
  if (isBelowWindow) {
    float toFlat = (WINDOW_Z - start.z) / ray.z;
    if (ray.z <= 0.0 || toFlat > middle + sqrt(inside)) return -1.0;
    isFlat = toFlat > distance;
    distance = max(distance, toFlat);
  }
  if (distance < 0.0) return -1.0;
  hit = start + ray * distance;
  if (!isBelowWindow && hit.z < WINDOW_Z) return -1.0;
  return distance * radius;
}

vec3 shade(int index, vec3 hit, bool isFlat, vec3 direction) {
  float pixel = 1.0 / (unit * balls[index].w);
  float fromAxis = length(hit.xy);
  vec3 normal = isFlat ? vec3(0, 0, -1) : hit;

  // A rounded edge around the glass, which catches the light.
  float rim = isFlat ? smoothstep(WINDOW - RIM - pixel, WINDOW - RIM + pixel, fromAxis) : 0.0;
  if (rim > 0.0) {
    float across = (fromAxis - WINDOW + RIM) / RIM;
    normal = normalize(vec3(hit.xy / fromAxis * mix(-0.9, 0.9, across), -1));
  }

  vec3 base = paints[index];
  if (hit.z > 0.0) {
    float detail = log2(max(1.0, 256.0 / (BADGE * unit * balls[index].w)));
    vec2 inCell = clamp(vec2(hit.x, -hit.y) / BADGE * 0.5 + 0.5, 0.0, 1.0);
    float ink = textureLod(numbers, vec2((float(index) + inCell.x) / float(BALLS), inCell.y), detail).r;
    float onBadge = 1.0 - smoothstep(BADGE - pixel, BADGE + pixel, fromAxis);
    base = mix(base, mix(vec3(0.75, 0.74, 0.71), vec3(0.006), ink), onBadge);
  }

  vec3 facing = turns[index] * normal;
  float lamp = max(0.0, dot(facing, normalize(vec3(-0.35, 0.85, 0.55))));
  float glow = 0.5 + 0.5 * facing.y;
  vec3 light = base * (lamp * 1.05 + 0.07 * glow);
  if (isFlat && rim < 1.0) light = mix(lookInside(hit, direction * turns[index]), light, rim);
  return light + room(reflect(direction, facing)) * fresnel(-dot(direction, facing));
}

/** Returns the color of the nearest ball, or of what's behind them. */
vec3 trace(vec3 origin, vec3 direction, vec3 behind) {
  float nearest = 1e9;
  int index = -1;
  vec3 hit;
  bool isFlat;
  for (int i = 0; i < BALLS; i++) {
    vec3 thisHit;
    bool isThisFlat;
    float distance = reach(i, origin, direction, thisHit, isThisFlat);
    if (distance < 0.0 || distance > nearest) continue;
    nearest = distance;
    index = i;
    hit = thisHit;
    isFlat = isThisFlat;
  }
  if (index < 0) return behind;
  return shade(index, hit, isFlat, direction);
}

/** Black, and barely gray behind the ball so that it stands out. */
vec3 lookIntoVoid(vec2 onScreen) {
  return vec3(0.0065 * exp(-dot(onScreen, onScreen) * 0.22));
}

vec3 look(vec2 pixel, vec3 behind) {
  vec3 forward = normalize(-EYE);
  vec3 up = vec3(0, -forward.z, forward.y);
  vec2 onScreen = (pixel - center) / unit;
  vec3 direction = normalize(vec3(onScreen.x, 0, 0) + up * onScreen.y - EYE);
  return trace(EYE, direction, behind);
}

void main() {
  vec3 behind = lookIntoVoid((gl_FragCoord.xy - center) / unit);
  vec3 light = vec3(0);
  for (int y = 0; y < samples; y++) {
    for (int x = 0; x < samples; x++) {
      vec2 offset = (vec2(x, y) + 0.5) / float(samples) - 0.5;
      light += look(gl_FragCoord.xy + offset, behind);
    }
  }
  light /= float(samples * samples);

  light = light * (2.51 * light + 0.03) / (light * (2.43 * light + 0.59) + 0.14);
  light = pow(clamp(light, 0.0, 1.0), vec3(1.0 / 2.2));
  // Noise too faint to see, which keeps the dark from turning into stripes.
  float noise = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
  color = vec4(light + (noise - 0.5) / 128.0, 1);
}`;
