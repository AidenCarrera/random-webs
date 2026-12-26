import { COLOR_COUNT } from "./flock";

const HEADER = `#version 300 es
precision highp float;

uniform vec2 screen;

vec4 place(vec2 point) {
  vec2 clip = point / screen * 2.0 - 1.0;
  return vec4(clip.x, -clip.y, 0.0, 1.0);
}
`;

const COLORS = `
uniform int coloring;
uniform vec3 palette[${COLOR_COUNT}];
uniform vec2 speeds;

const vec3 HAWK = vec3(1.0, 0.98, 0.93);

vec3 getColor(float index, vec2 velocity) {
  if (index >= ${COLOR_COUNT}.0) return HAWK;
  if (coloring == 0) return palette[int(index)];
  if (coloring == 1) {
    // The palette, as a wheel of directions.
    float turn = atan(velocity.y, velocity.x) / 6.2832 * ${COLOR_COUNT}.0 + ${COLOR_COUNT}.0;
    vec3 from = palette[int(turn) % ${COLOR_COUNT}];
    vec3 to = palette[(int(turn) + 1) % ${COLOR_COUNT}];
    return mix(from, to, smoothstep(0.0, 1.0, fract(turn)));
  }
  float pace = clamp((length(velocity) - speeds.x) / max(speeds.y - speeds.x, 0.1), 0.0, 1.0);
  return mix(vec3(0.14, 0.42, 0.3), vec3(0.92, 1.0, 0.5), pace);
}
`;

/** An arrowhead, pointing the way it flies. */
export const BOID_VERTEX = `${HEADER}${COLORS}
layout(location = 0) in vec4 path;
layout(location = 1) in vec4 motion;

out vec3 tint;

const vec2 SHAPE[4] = vec2[](
  vec2(1.75, 0.0), vec2(-1.0, 0.68), vec2(-0.48, 0.0), vec2(-1.0, -0.68)
);

void main() {
  vec2 heading = normalize(motion.xy + vec2(0.00001, 0.0));
  vec2 corner = SHAPE[gl_VertexID] * motion.z;
  vec2 turned = vec2(
    corner.x * heading.x - corner.y * heading.y,
    corner.x * heading.y + corner.y * heading.x
  );
  gl_Position = place(path.xy + turned);
  tint = getColor(motion.w, motion.xy);
}`;

export const BOID_FRAGMENT = `#version 300 es
precision highp float;
in vec3 tint;
out vec4 color;
void main() {
  color = vec4(tint, 1.0);
}`;

const STROKE = `
uniform float width;

out vec3 tint;
/** Along the line in pixels, and across it from -1 to 1. */
out vec3 spot;

void stretch(vec2 from, vec2 to) {
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  float span = distance(from, to);
  vec2 along = span > 0.001 ? (to - from) / span : vec2(1.0, 0.0);
  vec2 across = vec2(-along.y, along.x);
  vec2 end = corner.x > 0.0 ? to : from;
  gl_Position = place(end + (along * corner.x + across * corner.y) * width);
  spot = vec3((corner.x > 0.0 ? span : 0.0) + corner.x * width, corner.y * width, span);
}
`;

/** The bit of line a boid covered in one step. */
export const TRAIL_VERTEX = `${HEADER}${COLORS}${STROKE}
layout(location = 0) in vec4 path;
layout(location = 1) in vec4 motion;

void main() {
  stretch(path.zw, path.xy);
  tint = getColor(motion.w, motion.xy) * (motion.w >= ${COLOR_COUNT}.0 ? 1.4 : 1.0);
}`;

export const WALL_VERTEX = `${HEADER}${STROKE}
layout(location = 0) in vec4 path;

void main() {
  stretch(path.xy, path.zw);
  tint = vec3(0.55, 0.62, 0.48);
}`;

export const TRAIL_FRAGMENT = `#version 300 es
precision highp float;
uniform float width;
uniform float strength;
in vec3 tint;
in vec3 spot;
out vec4 color;
void main() {
  // Each step only paints its own stretch, so slow boids don't burn in.
  float inside = step(0.0, spot.x) * step(spot.x, spot.z);
  float across = spot.y / width;
  float glow = exp(-across * across * 14.0) + exp(-across * across * 3.5) * 0.22;
  color = vec4(tint * glow * inside * strength, 1.0);
}`;

export const WALL_FRAGMENT = `#version 300 es
precision highp float;
uniform float width;
in vec3 tint;
in vec3 spot;
out vec4 color;
void main() {
  float along = spot.x - clamp(spot.x, 0.0, spot.z);
  float away = length(vec2(along, spot.y));
  float line = smoothstep(2.8, 1.8, away);
  float glow = pow(max(0.0, 1.0 - away / width), 3.0) * 0.3;
  color = vec4(tint, max(line, glow));
}`;

export const COVER_VERTEX = `#version 300 es
out vec2 uv;
void main() {
  // One triangle that reaches past the corners.
  uv = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0;
  gl_Position = vec4(uv * 2.0 - 1.0, 0.0, 1.0);
}`;

/** Bright paint fades quickly and leaves a haze that takes its time. */
export const FADE_FRAGMENT = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform sampler2D paint;
uniform float time;
in vec2 uv;
out vec4 color;
void main() {
  vec3 old = texture(paint, uv).rgb;
  float brightness = max(old.r, max(old.g, old.b));
  float kept = mix(0.982, 0.9, smoothstep(0.02, 0.45, brightness));
  color = vec4(max(old * pow(kept, time) - 0.0004 * time, 0.0), 1.0);
}`;

export const SHOW_FRAGMENT = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform sampler2D paint;
in vec2 uv;
out vec4 color;
void main() {
  vec3 light = texture(paint, uv).rgb;
  color = vec4(1.0 - exp(-light * 1.3), 1.0);
}`;
