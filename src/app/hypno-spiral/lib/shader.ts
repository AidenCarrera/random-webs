const MAX_COLORS = 6;
export const MAX_RIPPLES = 6;

export const VERTEX_SHADER = `#version 300 es
void main() {
  // One triangle that covers the whole canvas.
  vec2 corner = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(corner * 2.0 - 1.0, 0, 1);
}`;

export const FRAGMENT_SHADER = `#version 300 es
precision highp float;

const float TAU = 6.2831853;

uniform vec2 size; // The canvas, in CSS pixels, like every other length here.
uniform float pixelRatio;
uniform vec2 pointer; // From 0 to 1 on each axis.
uniform int shape;
uniform float gap;
uniform float arms;
uniform float turn;
uniform float wave;
uniform vec3 colors[${MAX_COLORS}];
uniform int colorCount;
uniform float colorScale;
uniform float colorShift;
uniform vec3 ripples[${MAX_RIPPLES}]; // Position and age in seconds.
uniform int rippleCount;
out vec4 color;

/** The distance from the center, bent so equal distances outline the shape. */
float shapeRadius(vec2 p) {
  if (shape == 1) {
    vec2 q = pow(abs(p), vec2(5));
    return pow(q.x + q.y, 0.2);
  }
  float angle = atan(p.x, p.y);
  if (shape == 2) {
    float point = abs(fract(angle * 5.0 / TAU) - 0.5) * 2.0;
    return length(p) * (1.45 - 0.6 * point);
  }
  if (shape == 3) return length(p) * (1.0 - 0.16 * cos(angle * 6.0));
  return length(p);
}

vec2 ripple(vec2 p) {
  vec2 push = vec2(0);
  for (int i = 0; i < rippleCount; i++) {
    vec2 away = p - ripples[i].xy;
    float age = ripples[i].z;
    float behind = age * 480.0 - length(away);
    float strength = 26.0 * exp(-abs(behind) / 80.0 - age * 1.4);
    push += normalize(away + 0.001) * sin(behind * 0.06) * strength;
  }
  return p - push;
}

/** Finds which radius a wave has pushed to this one. */
float undoWave(float radius, float height, float frequency) {
  float source = radius;
  for (int i = 0; i < 5; i++) {
    float angle = source * frequency - wave;
    float error = source + height * sin(angle) - radius;
    source -= error / (1.0 + height * frequency * cos(angle));
  }
  return source;
}

vec3 paletteColor(float position) {
  float place = fract(position) * float(colorCount);
  int index = int(place);
  return mix(colors[index], colors[(index + 1) % colorCount], fract(place));
}

void main() {
  vec2 p = ripple(gl_FragCoord.xy / pixelRatio - size / 2.0);

  // The top half of the screen bends the lines, the bottom half thickens them.
  float bend = max(0.0, 1.0 - pointer.y * 2.0);
  float weight = max(0.0, pointer.y * 2.0 - 1.0);
  float width = mix(2.0, max(2.0, gap * 0.8), weight);

  // Any higher and neighboring lines would cross.
  float frequency = mix(0.02, 0.1, pointer.x);
  float height = bend * min(16.0, 0.85 / frequency);
  float radius = undoWave(shapeRadius(p), height, frequency);

  // Lines sit wherever this is a whole number.
  float twist = arms * atan(p.y, p.x) / TAU - turn;
  float phase = radius / gap + twist;
  float line = round(phase);

  // The angle jumps by a whole number of lines at the seam, so undo that.
  vec2 slope = vec2(dFdx(phase), dFdy(phase));
  if (arms > 0.0) slope -= arms * round(slope / arms);
  float fromLine = abs(phase - line) / max(length(slope), 0.0001);
  float ink = 1.0 - smoothstep(-0.75, 0.75, fromLine - width * pixelRatio / 2.0);

  float lineRadius = (line - twist) * gap;
  color = vec4(paletteColor(lineRadius * colorScale + colorShift) * ink, 1);
}`;
