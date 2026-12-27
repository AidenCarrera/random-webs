import { GRID, TILE } from "./atlas";
import { AGE_COLORS } from "./colors";

/** How far a square reaches past its universe, to fit a ring around it. */
const MARGIN = 2;

export const COVER = `
void main() {
  // One triangle that covers everything.
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4.0 - 1.0;
  gl_Position = vec4(corner, 0.0, 1.0);
}`;

/** One generation, in every universe at once. Cells store their age. */
export const STEP = `
precision highp int;
precision highp usampler2D;
uniform usampler2D cells, rules;
uniform int phase;
out uint age;

void main() {
  ivec2 cell = ivec2(gl_FragCoord.xy);
  ivec2 tile = cell / ${TILE};
  int neighbors = 0;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      if (x == 0 && y == 0) continue;
      // Each universe wraps around its own edges.
      ivec2 spot = tile * ${TILE} + (cell + ivec2(x, y) & ${TILE - 1});
      if (texelFetch(cells, spot, 0).r > 0u) neighbors++;
    }
  }

  uint before = texelFetch(cells, cell, 0).r;
  uint rule = texelFetch(rules, tile, 0)[phase];
  bool lives = (rule >> (before > 0u ? neighbors + 9 : neighbors) & 1u) == 1u;
  age = lives ? min(before + 1u, 255u) : 0u;
}`;

/** Counts the cells of a universe, and judges how busy it is. */
export const CENSUS = `
precision highp float;
precision highp int;
precision highp usampler2D;
uniform usampler2D cells, before;
uniform int fewChanges;
out vec4 result;

void main() {
  ivec2 corner = ivec2(gl_FragCoord.xy) * ${TILE};
  int population = 0;
  int changes = 0;
  for (int y = 0; y < ${TILE}; y++) {
    for (int x = 0; x < ${TILE}; x++) {
      ivec2 cell = corner + ivec2(x, y);
      bool isAlive = texelFetch(cells, cell, 0).r > 0u;
      bool wasAlive = texelFetch(before, cell, 0).r > 0u;
      if (isAlive) population++;
      if (isAlive != wasAlive) changes++;
    }
  }
  int state = population == 0 ? 0 : changes == 0 ? 1 : changes <= fewChanges ? 2 : 3;
  result = vec4(population & 255, population >> 8, state, 255) / 255.0;
}`;

/** One square for each universe that is shown. */
export const SQUARES = `
precision highp float;
precision highp int;
uniform vec2 stage;
uniform vec3 view;
uniform vec2 starts[${GRID}];
uniform ivec2 first, board;
uniform int across;
uniform sampler2D census;
uniform int highlighted;
uniform ivec2 spared;
uniform float dimming;
out vec2 spot;
flat out ivec2 tile;
flat out float strength;

void main() {
  tile = first + ivec2(gl_InstanceID % across, gl_InstanceID / across);
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  spot = mix(vec2(-${MARGIN}), vec2(board + ${MARGIN}), corner);
  vec2 start = vec2(starts[tile.x].x, starts[tile.y].y);
  vec2 place = (start + spot - view.xy) * view.z;
  gl_Position = vec4(place / stage * vec2(2.0, -2.0), 0.0, 1.0);

  strength = tile == spared ? 1.0 : 1.0 - dimming;
  int state = int(texelFetch(census, tile, 0).b * 255.0 + 0.5);
  if (highlighted >= 0 && state != highlighted) strength *= 0.12;
}`;

/** The cells inside a square. The second channel says what happens next. */
export const CELLS = `
precision highp float;
precision highp int;
precision highp usampler2D;
uniform usampler2D cells;
uniform ivec2 board, ringed;
uniform vec3 colors[${AGE_COLORS.length}];
uniform float pixelsPerCell, opacity;
uniform bool showsFates;
in vec2 spot;
flat in ivec2 tile;
flat in float strength;
out vec4 color;

const vec3 GAP = vec3(0.035, 0.04, 0.066);
const vec3 VOID = vec3(0.075, 0.086, 0.133);
const vec3 GHOST = vec3(0.22, 0.84, 0.94);

vec4 getColor(vec2 spot) {
  ivec2 cell = ivec2(floor(spot));
  if (cell != clamp(cell, ivec2(0), board - 1)) {
    vec2 outside = max(-spot, spot - vec2(board));
    float width = max(outside.x, outside.y) * pixelsPerCell;
    bool isRing = tile == ringed && width > 1.0 && width < 3.5;
    return isRing ? vec4(1.0) : vec4(0.0);
  }

  // Cells pull apart into rounded squares once there is room for it.
  vec2 offset = fract(spot) - 0.5;
  float gap = smoothstep(4.0, 9.0, pixelsPerCell) * 0.07;
  float curve = gap * 2.0;
  bool isInside = length(max(abs(offset) - (0.5 - gap - curve), 0.0)) <= curve;
  if (!isInside) return vec4(GAP, 1.0);

  uvec2 now = texelFetch(cells, tile * board + cell, 0).rg;
  bool isAlive = now.r > 0u;
  vec3 result = VOID;
  if (isAlive) {
    float doublings = log2(float(now.r));
    int index = min(int(doublings), ${AGE_COLORS.length - 2});
    result = mix(colors[index], colors[index + 1], doublings - float(index));
  }
  if (showsFates) {
    bool willLive = (now.g & 1u) == 1u;
    float size = length(offset);
    if (!isAlive && willLive && size < 0.14) result = vec3(0.6);
    if (isAlive && !willLive && size < 0.2) result = VOID;
  }
  if ((now.g & 2u) == 2u) result = mix(result, GHOST, 0.65);
  return vec4(result, 1.0);
}

void main() {
  // Averages everything under the pixel, so tiny cells don't shimmer.
  float reach = 1.0 / pixelsPerCell;
  int samples = clamp(int(ceil(reach)), 2, 4);
  color = vec4(0.0);
  for (int y = 0; y < samples; y++) {
    for (int x = 0; x < samples; x++) {
      vec2 offset = (vec2(x, y) + 0.5) / float(samples) - 0.5;
      color += getColor(spot + offset * reach);
    }
  }
  color *= strength * opacity / float(samples * samples);
}`;
