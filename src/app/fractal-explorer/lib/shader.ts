import { ESCAPE_RADIUS_SQUARED } from "./orbit";

export const ORBIT_COLUMNS = 1024;

export const VERTEX_SHADER = `#version 300 es
void main() {
  // One triangle that covers the screen.
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4.0 - 1.0;
  gl_Position = vec4(corner, 0.0, 1.0);
}`;

/** The same steps as countSteps, plus the slope and the colors. */
export const FRAGMENT_SHADER = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;

uniform sampler2D orbit;
uniform int zeroAt, orbitLength, maxSteps, headStart;
uniform bool isJulia;
uniform vec2 offset, growth;
uniform float pixel;
uniform vec3 colors[5];
uniform float side, bands, shift, relief, darkness;
out vec4 color;

vec2 follow(int index) {
  return texelFetch(orbit, ivec2(index & ${ORBIT_COLUMNS - 1}, index >> ${Math.log2(ORBIT_COLUMNS)}), 0).xy;
}

vec2 multiply(vec2 a, vec2 b) {
  return vec2(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x);
}

vec3 getColor(float steps, vec2 slope, float distance) {
  float place = fract(sqrt(steps) * bands + shift) * 5.0;
  int index = int(place);
  vec3 base = mix(colors[index % 5], colors[(index + 1) % 5], smoothstep(0.0, 1.0, fract(place)));

  // Lit from the top left, as if the steps were terraces on a hillside.
  float size = length(slope);
  vec2 facing = size > 0.0 && size < 1e30 ? slope / size : vec2(0.0);
  float light = max(0.0, (dot(facing, vec2(-0.7071, 0.7071)) + 1.2) / 2.2);
  // Dark space between bright edges, however deep it goes.
  float nearness = 1.0 / (1.0 + distance / side * 22.0);
  return base * mix(1.0, 0.25 + light * 1.5, relief) * mix(1.0, nearness * 1.25, darkness);
}

void main() {
  vec2 start = (gl_FragCoord.xy + offset) * pixel;
  vec2 push = isJulia ? vec2(0.0) : start;
  float spreadStep = isJulia ? 0.0 : pixel;
  vec2 drift = multiply(growth, start);
  // How fast this point moves away from its neighbor, one pixel over.
  vec2 spread = growth * pixel;

  int index = headStart;
  int last = (zeroAt > 0 ? zeroAt : orbitLength) - 1;
  vec2 path = follow(index);
  vec2 z = path + drift;
  color = vec4(colors[0] * 0.3, 1.0);

  for (int step = headStart + 1; step <= maxSteps; step++) {
    spread = 2.0 * multiply(z, spread) + vec2(spreadStep, 0.0);
    drift = multiply(2.0 * path + drift, drift) + push;
    index++;
    path = follow(index);
    z = path + drift;

    float size = dot(z, z);
    if (size > ${ESCAPE_RADIUS_SQUARED}.0) {
      float steps = float(step) + 1.0 - log2(0.5 * log2(size));
      vec2 slope = multiply(z, vec2(spread.x, -spread.y));
      float distance = 0.5 * sqrt(size) * log(size) / max(length(spread), 1e-30);
      color = vec4(getColor(max(0.0, steps), slope, distance), 1.0);
      return;
    }
    if (size < dot(drift, drift) || index == last) {
      drift = z;
      index = zeroAt;
      last = orbitLength - 1;
      path = vec2(0.0);
    }
  }
}`;
