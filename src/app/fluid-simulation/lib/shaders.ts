// Distances are in screen heights and speeds in heights per second, so the
// fluid behaves the same on every screen.

/** Zooms in just enough to hide the edges, where the fluid looks ragged. */
export const OVERSCAN = 1.03;

/** Carries a surface along with the fluid. */
export const ADVECT = `
in vec2 uv;
uniform sampler2D source, velocity;
uniform float seconds, aspect, keep;
out vec4 color;

void main() {
  vec2 flow = texture(velocity, uv).xy / vec2(aspect, 1.0);
  color = texture(source, uv - flow * seconds) * keep;
}`;

/** Paints a stroke. How it mixes in is up to the blend mode. */
export const STROKE = `
in vec2 uv;
uniform vec2 from, to;
uniform vec3 value;
uniform float aspect, radius, spin, strength;
out vec4 color;

void main() {
  vec2 stroke = to - from;
  vec2 offset = vec2(uv.x * aspect, uv.y) - from;
  float along = dot(offset, stroke) / max(dot(stroke, stroke), 1e-7);
  offset = (offset - stroke * clamp(along, 0.0, 1.0)) / radius;

  float falloff = exp(-dot(offset, offset));
  vec3 turn = vec3(-offset.y, offset.x, 0.0) * spin;
  color = vec4(value + turn, falloff * strength);
}`;

export const CURL = `
in vec2 uv;
uniform sampler2D velocity;
out float curl;

void main() {
  float left = textureOffset(velocity, uv, ivec2(-1, 0)).y;
  float right = textureOffset(velocity, uv, ivec2(1, 0)).y;
  float bottom = textureOffset(velocity, uv, ivec2(0, -1)).x;
  float top = textureOffset(velocity, uv, ivec2(0, 1)).x;
  curl = 0.5 * (right - left - top + bottom);
}`;

/** Feeds the small whirls that the coarse grid would otherwise smooth out. */
export const WHIRL = `
in vec2 uv;
uniform sampler2D velocity, curl;
uniform float amount;
out vec4 color;

void main() {
  float left = abs(textureOffset(curl, uv, ivec2(-1, 0)).x);
  float right = abs(textureOffset(curl, uv, ivec2(1, 0)).x);
  float bottom = abs(textureOffset(curl, uv, ivec2(0, -1)).x);
  float top = abs(textureOffset(curl, uv, ivec2(0, 1)).x);
  vec2 slope = vec2(top - bottom, left - right);
  float spin = texture(curl, uv).x;
  // Faint whirls get nothing, or the fluid would never come to rest.
  spin *= smoothstep(0.02, 0.12, abs(spin));
  vec2 push = slope / (length(slope) + 1e-5) * spin;
  color = vec4(texture(velocity, uv).xy + push * amount, 0.0, 1.0);
}`;

export const DIVERGENCE = `
in vec2 uv;
uniform sampler2D velocity;
out float divergence;

void main() {
  vec2 center = texture(velocity, uv).xy;
  float left = textureOffset(velocity, uv, ivec2(-1, 0)).x;
  float right = textureOffset(velocity, uv, ivec2(1, 0)).x;
  float bottom = textureOffset(velocity, uv, ivec2(0, -1)).y;
  float top = textureOffset(velocity, uv, ivec2(0, 1)).y;

  // Nothing flows through the edges of the screen.
  ivec2 cell = ivec2(gl_FragCoord.xy);
  ivec2 last = textureSize(velocity, 0) - 1;
  if (cell.x == 0) left = -center.x;
  if (cell.x == last.x) right = -center.x;
  if (cell.y == 0) bottom = -center.y;
  if (cell.y == last.y) top = -center.y;
  divergence = 0.5 * (right - left + top - bottom);
}`;

/** One of many rounds that settle on the pressure, sped up with momentum. */
export const PRESSURE = `
in vec2 uv;
uniform sampler2D pressure, older, divergence;
uniform float momentum;
out float next;

void main() {
  next = 0.25 * (
    textureOffset(pressure, uv, ivec2(-1, 0)).x +
    textureOffset(pressure, uv, ivec2(1, 0)).x +
    textureOffset(pressure, uv, ivec2(0, -1)).x +
    textureOffset(pressure, uv, ivec2(0, 1)).x -
    texture(divergence, uv).x
  );
  next = mix(texture(older, uv).x, next, momentum);
}`;

/** Lets the pressure even out the flow, which keeps it from piling up. */
export const RELEASE = `
in vec2 uv;
uniform sampler2D pressure, velocity;
out vec4 color;

void main() {
  vec2 slope = 0.5 * vec2(
    textureOffset(pressure, uv, ivec2(1, 0)).x -
      textureOffset(pressure, uv, ivec2(-1, 0)).x,
    textureOffset(pressure, uv, ivec2(0, 1)).x -
      textureOffset(pressure, uv, ivec2(0, -1)).x
  );
  color = vec4(texture(velocity, uv).xy - slope, 0.0, 1.0);
}`;

/** Position and speed of one particle per pixel. */
export const MOVE_PARTICLES = `
uniform sampler2D particles, velocity;
uniform float seconds, aspect, frame, turnover;
out vec4 particle;

// PCG3D, from Jarzynski and Olano's "Hash Functions for GPU Rendering".
vec3 random(uvec3 v) {
  v = v * 1664525u + 1013904223u;
  v += v.yzx * v.zxy;
  v ^= v >> 16u;
  v += v.yzx * v.zxy;
  return vec3(v) / 4294967295.0;
}

void main() {
  ivec2 cell = ivec2(gl_FragCoord.xy);
  particle = texelFetch(particles, cell, 0);
  // They lag a little behind the fluid, which draws out bright threads.
  vec2 flow = texture(velocity, particle.xy).xy;
  particle.zw = mix(flow, particle.zw, exp(-seconds * 26.0));
  particle.xy += particle.zw * seconds / vec2(aspect, 1.0);

  // A few start over somewhere else each frame, or they would end up in clumps.
  vec3 chance = random(uvec3(cell, uint(frame)));
  bool isOutside = particle.xy != clamp(particle.xy, 0.0, 1.0);
  if (isOutside || chance.z < turnover) particle = vec4(chance.xy, 0.0, 0.0);
}`;

const RAMP = `
uniform vec3 colors[5];

vec3 ramp(float place) {
  float position = clamp(place, 0.0, 1.0) * 4.0;
  int index = min(int(position), 3);
  return mix(colors[index], colors[index + 1], position - float(index));
}`;

/** Points, or streaks when there is a tail. */
export const PARTICLE_VERTEX = `
uniform sampler2D particles, ink;
uniform float aspect, tail, size;
flat out vec3 glow;
${RAMP}

void main() {
  int verticesEach = tail > 0.0 ? 2 : 1;
  int index = gl_VertexID / verticesEach;
  int columns = textureSize(particles, 0).x;
  vec4 particle = texelFetch(particles, ivec2(index % columns, index / columns), 0);
  float speed = length(particle.zw);
  vec4 tint = texture(ink, particle.xy);

  float energy = 1.0 - exp(-speed * 2.6);
  vec3 color = ramp(energy) * (1.0 - tint.a * 0.5) + tint.rgb * 0.7;
  glow = color * mix(0.28, tail > 0.0 ? 0.4 : 0.9, energy);

  vec2 place = particle.xy;
  if (gl_VertexID % verticesEach == 1) {
    place -= particle.zw * tail / vec2(aspect, 1.0);
  }
  gl_PointSize = size * (1.0 + energy);
  gl_Position = vec4((place * 2.0 - 1.0) * ${OVERSCAN}, 0.0, 1.0);
}`;

export const PARTICLE_FRAGMENT = `
flat in vec3 glow;
uniform float tail;
out vec4 color;

void main() {
  vec2 offset = gl_PointCoord * 2.0 - 1.0;
  float shape = tail > 0.0 ? 1.0 : max(0.0, 1.0 - dot(offset, offset));
  color = vec4(glow * shape, 1.0);
}`;

export const INK = `
in vec2 uv;
uniform sampler2D ink;
uniform vec3 base;
uniform float brightness, gloss;
out vec4 color;

void main() {
  vec2 place = (uv - 0.5) / ${OVERSCAN} + 0.5;
  vec4 paint = texture(ink, place);
  // The thicker the ink the higher it stands, so its edges catch the light.
  vec2 slope = 32.0 * vec2(
    textureOffset(ink, place, ivec2(1, 0)).a -
      textureOffset(ink, place, ivec2(-1, 0)).a,
    textureOffset(ink, place, ivec2(0, 1)).a -
      textureOffset(ink, place, ivec2(0, -1)).a
  );
  vec3 surface = normalize(vec3(-slope, 1.0));
  float shine = pow(max(0.0, dot(surface, normalize(vec3(-0.5, 0.7, 0.9)))), 12.0);
  float light = mix(1.0, 0.55 + shine, gloss);
  color = vec4(base + paint.rgb * brightness * light + shine * paint.a * gloss * 0.12, 1.0);
}`;

/** Adds a glow and brings the bright parts back into range. */
export const FINISH = `
in vec2 uv;
uniform sampler2D scene;
out vec4 color;

void main() {
  vec3 light = texture(scene, uv).rgb;
  light += textureLod(scene, uv, 3.0).rgb * 0.35;
  light += textureLod(scene, uv, 5.0).rgb * 0.3;
  light = 1.0 - exp(-light * 1.4);
  // A hint of noise hides the steps in dark gradients.
  float noise = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  color = vec4(light + (noise - 0.5) / 255.0, 1.0);
}`;
