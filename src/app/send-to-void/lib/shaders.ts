/** Seconds after which the disk looks the same again. */
export const DISK_LOOP_SECONDS = 16;

export const COVER_VERTEX = `#version 300 es
out vec2 uv;
void main() {
  // One triangle that reaches past the corners.
  uv = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0;
  gl_Position = vec4(uv * 2.0 - 1.0, 0.0, 1.0);
}`;

/**
 * Follows light backward from the eye. Near the hole it bends, so the far side
 * of the disk shows up above and below. The horizon has a radius of 1.
 */
export const HOLE_FRAGMENT = `#version 300 es
precision highp float;

uniform vec2 center;
uniform float radius;
uniform float time;
uniform vec2 view;
uniform float flare;

out vec4 color;

const float EYE = 15.0;
/** Light that comes any closer than this never gets away. */
const float SHADOW = 2.598;
const float INNER = 2.7;
const float OUTER = 8.6;
const float LOOP = ${DISK_LOOP_SECONDS}.0;
const int STEPS = 120;

float hash(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

/** Smooth noise that repeats every so many cells going up. */
float noise(vec2 p, float period, float seed) {
  vec2 cell = floor(p);
  vec2 f = p - cell;
  f = f * f * (3.0 - 2.0 * f);
  float below = mod(cell.y, period);
  float above = mod(cell.y + 1.0, period);
  return mix(
    mix(hash(vec3(cell.x, below, seed)), hash(vec3(cell.x + 1.0, below, seed)), f.x),
    mix(hash(vec3(cell.x, above, seed)), hash(vec3(cell.x + 1.0, above, seed)), f.x),
    f.y
  );
}

/** Streaks of gas, wound up by how much faster the inside turns. */
float gas(float r, float angle, float age, float seed) {
  float turned = angle - age * 5.2 * pow(r, -1.5);
  float around = turned / 6.28318 + 2.0;
  float total = noise(vec2(r * 3.2, around * 7.0), 7.0, seed) * 0.5;
  total += noise(vec2(r * 7.0, around * 15.0), 15.0, seed + 1.0) * 0.3;
  total += noise(vec2(r * 17.0, around * 31.0), 31.0, seed + 2.0) * 0.2;
  return total;
}

vec4 paintDisk(vec3 hit, vec3 ray) {
  float r = length(hit.xz);
  if (r < INNER || r > OUTER) return vec4(0.0);
  float angle = atan(hit.z, hit.x);

  // Two copies take turns, before either one gets wound up too tightly.
  float a = mod(time, LOOP);
  float b = mod(time + LOOP * 0.5, LOOP);
  float weight = abs(a / LOOP * 2.0 - 1.0);
  float streaks = mix(gas(r, angle, a, 3.0), gas(r, angle, b, 11.0), weight);

  float place = (r - INNER) / (OUTER - INNER);
  float density = smoothstep(0.0, 0.06, place) * pow(1.0 - place, 1.4);
  density *= smoothstep(0.22, 0.8, streaks) * 1.5 + 0.12;

  vec3 hot = mix(vec3(1.0, 0.86, 1.0), vec3(0.72, 0.36, 1.0), smoothstep(0.0, 0.16, place));
  vec3 cool = mix(vec3(0.62, 0.12, 0.62), vec3(0.1, 0.13, 0.55), smoothstep(0.25, 0.85, place));
  vec3 gasColor = mix(hot, cool, smoothstep(0.08, 0.5, place));

  // Gas on its way toward you is brighter.
  vec3 heading = normalize(vec3(-hit.z, 0.0, hit.x));
  float speed = 0.56 * sqrt(INNER / r);
  float boost = pow(1.0 / (1.0 + speed * dot(heading, ray)), 3.0);
  float light = pow(INNER / r, 1.6) * boost * (1.9 + flare * 3.0);
  return vec4(gasColor * light * density, min(1.0, density * 1.1));
}

vec3 paintStars(vec3 direction) {
  vec3 total = vec3(0.0);
  for (int layer = 0; layer < 2; layer++) {
    float size = layer == 0 ? 38.0 : 90.0;
    vec3 p = direction * size;
    vec3 cell = floor(p);
    float chance = hash(cell + float(layer) * 71.0);
    if (chance < 0.965) continue;
    vec3 spot = cell + 0.3 + 0.4 * vec3(hash(cell + 1.0), hash(cell + 2.0), hash(cell + 3.0));
    float away = length(cross(direction, spot)) * 9.0;
    float glow = exp(-away * away * (layer == 0 ? 3.5 : 5.0));
    vec3 tint = mix(vec3(0.75, 0.7, 1.0), vec3(1.0, 0.94, 0.9), hash(cell + 5.0));
    total += tint * glow * (chance - 0.965) * 20.0;
  }
  // The faintest bit of dust, so the sky isn't perfectly empty.
  float dust = noise(direction.xy * 3.0 + direction.z * 2.0, 1000.0, 7.0);
  return total + vec3(0.0016, 0.0009, 0.004) * dust;
}

void main() {
  vec2 p = (gl_FragCoord.xy - center) / radius;
  vec3 ray = normalize(vec3(p * SHADOW / EYE, -1.0));

  float cx = cos(view.y), sx = sin(view.y);
  float cy = cos(view.x), sy = sin(view.x);
  mat3 turn = mat3(cy, 0.0, -sy, 0.0, 1.0, 0.0, sy, 0.0, cy)
    * mat3(1.0, 0.0, 0.0, 0.0, cx, -sx, 0.0, sx, cx);
  vec3 position = turn * vec3(0.0, 0.0, EYE);
  ray = turn * ray;

  vec3 momentum = cross(position, ray);
  float momentum2 = dot(momentum, momentum);
  vec3 light = vec3(0.0);
  float clear = 1.0;

  if (momentum2 > 100.0) {
    // Too far out to hit anything, and barely bent.
    vec3 inward = normalize(cross(momentum, ray));
    ray = normalize(ray + inward * 2.0 / sqrt(momentum2));
  } else {
    for (int i = 0; i < STEPS; i++) {
      float r = length(position);
      if (r < 1.0) {
        clear = 0.0;
        break;
      }
      if (r > EYE + 1.0 || clear < 0.01) break;
      float stride = clamp((r - 0.7) * 0.15, 0.03, 1.4);
      ray -= position * (1.5 * momentum2 / pow(r, 5.0)) * stride;
      vec3 next = position + ray * stride;
      if (position.y * next.y < 0.0) {
        vec3 hit = mix(position, next, position.y / (position.y - next.y));
        vec4 disk = paintDisk(hit, normalize(ray));
        light += disk.rgb * clear;
        clear *= 1.0 - disk.a;
      }
      position = next;
    }
    ray = normalize(ray);
  }
  light += paintStars(ray) * clear;

  // Bright gas lights up the space around it.
  float edge = length(p) - 1.0;
  light += vec3(0.24, 0.1, 0.5) * exp(-max(edge, 0.0) * 1.1) * smoothstep(-0.12, 0.25, edge) * (0.035 + flare * 0.16);

  light = 1.0 - exp(-light * 1.25);
  color = vec4(pow(light, vec3(1.0 / 2.1)), 1.0);
}`;

export const SHOW_FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D picture;
in vec2 uv;
out vec4 color;
void main() {
  // Dark gradients show steps without a little noise.
  float noise = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  color = vec4(texture(picture, uv).rgb + (noise - 0.5) / 255.0, 1.0);
}`;

/** How long a message takes to disappear completely. */
export const FALL_SECONDS = 5.5;

/** Scraps of a message, on their way around and in. */
export const SCRAP_VERTEX = `#version 300 es
precision highp float;

layout(location = 0) in vec2 start;
layout(location = 1) in vec2 source;
layout(location = 2) in float luck;

uniform vec2 screen;
uniform vec2 center;
uniform float radius;
uniform vec2 sheetSize;
uniform float scrapSize;
uniform float flatness;
uniform float seconds;
uniform float swirl;

out vec2 uv;
out float heat;
out float cover;

const float TRAVEL = 3.9;
const float TURNS = 2.0;

vec2 follow(float progress) {
  vec2 offset = start - center;
  float distance0 = length(offset);
  float angle = atan(offset.y, offset.x);
  if (swirl == 0.0) {
    return center + offset * pow(1.0 - progress * progress, 1.25);
  }

  // Caught, then around a few times, and only then in.
  float caught = smoothstep(0.0, 0.36, progress);
  float orbit = 2.8 + 0.3 * smoothstep(1.5, 6.0, distance0 / radius) + 0.3 * luck;
  orbit -= 0.5 * progress;
  float distance1 = mix(distance0, orbit * radius, caught);
  distance1 *= 1.0 - 0.75 * smoothstep(0.76, 1.0, progress);
  angle += swirl * 6.28318 * TURNS * pow(progress, 1.6) * (0.97 + 0.06 * luck);

  // Tipped a little more than the disk, to stand out from it.
  vec2 spot = vec2(cos(angle), sin(angle)) * distance1;
  spot.y *= mix(1.0, max(flatness, 0.4), caught);
  // Light from behind the hole bends around it, like the disk's does.
  float behind = smoothstep(0.0, 0.5, sin(angle) * swirl) * caught;
  float away = length(spot);
  float bent = (away + sqrt(away * away + 7.0 * radius * radius)) * 0.5;
  return center + spot * mix(1.0, bent / max(away, 0.001), behind * (1.0 - flatness));
}

void main() {
  float reach = length(start - center) / radius;
  // The closest scraps go first, and none quite together.
  float wait = 0.15 + luck * 0.35 + min(1.0, reach * 0.11);
  float progress = clamp((seconds - wait) / TRAVEL, 0.0, 1.0);

  vec2 spot = follow(progress);
  vec2 ahead = follow(min(1.0, progress + 0.006)) - spot;
  float speed = length(ahead);
  vec2 along = speed > 0.01 ? ahead / speed : vec2(1.0, 0.0);
  along = normalize(mix(vec2(1.0, 0.0), along, smoothstep(0.0, 0.3, progress)) + vec2(0.0001, 0.0));
  vec2 across = vec2(-along.y, along.x);

  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1) - 0.5;
  float thinner = mix(1.0, 0.6, smoothstep(0.1, 0.9, progress));
  float longer = scrapSize * thinner + speed * 1.1 * smoothstep(0.05, 0.3, progress);
  vec2 point = spot + along * corner.x * longer + across * corner.y * scrapSize * thinner;

  gl_Position = vec4(point.x / screen.x * 2.0 - 1.0, 1.0 - point.y / screen.y * 2.0, 0.0, 1.0);
  uv = (source + (corner + 0.5) * scrapSize) / sheetSize;
  heat = smoothstep(0.1, 0.85, progress);
  // The near side passes in front of the shadow, until it falls in.
  float depth = length(spot - center) / radius;
  float edge = swirl == 0.0 ? smoothstep(1.0, 1.35, depth) : 1.0;
  cover = edge * (1.0 - smoothstep(0.88, 1.0, progress));
}`;

export const SCRAP_FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D sheet;
in vec2 uv;
in float heat;
in float cover;
out vec4 color;
void main() {
  vec4 ink = texture(sheet, uv);
  vec3 glowing = mix(vec3(0.72, 0.36, 1.0), vec3(1.0, 0.88, 1.0), heat * heat) * ink.a;
  color = vec4(mix(ink.rgb, glowing, heat * 0.85), ink.a) * cover;
}`;
