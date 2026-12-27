import { FACE_BOX, HEIGHT, WIDTH } from "./artwork.ts";

const toFloat = (value: number) => value.toFixed(6);

export const NOTE_VERTEX = /* glsl */ `
uniform vec2 uBend;
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vPosition;

float lift(vec2 point) {
  return uBend.x * (point.x * point.x - 0.35) + uBend.y * point.x * point.y;
}

void main() {
  vUv = uv;
  vec3 point = vec3(position.xy, lift(position.xy));
  float slopeX = 2.0 * uBend.x * position.x + uBend.y * position.y;
  float slopeY = uBend.y * position.x;
  vNormal = normalMatrix * vec3(-slopeX, -slopeY, 1.0);
  vec4 view = modelViewMatrix * vec4(point, 1.0);
  vPosition = view.xyz;
  gl_Position = projectionMatrix * view;
}
`;

export const NOTE_FRAGMENT = /* glsl */ `
uniform sampler2D uFrontPrint, uFrontInk, uBackPrint, uBackInk;
uniform sampler2D uGlow, uFace;
uniform vec3 uDark, uShiftA, uShiftB;
/** From daylight at 0 to the UV lamp at 1. */
uniform float uLamp;
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vPosition;

const vec2 SIZE = vec2(${toFloat(WIDTH)}, ${toFloat(HEIGHT)});
const vec4 FACE_BOX = vec4(${FACE_BOX.map(toFloat).join(", ")});

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
  vec2 cell = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(cell), hash(cell + vec2(1, 0)), f.x),
    mix(hash(cell + vec2(0, 1)), hash(cell + vec2(1, 1)), f.x),
    f.y
  );
}

vec3 rainbow(float t) {
  return 0.55 + 0.45 * cos(6.28318 * (t + vec3(0.0, 0.33, 0.67)));
}

/** One line per whole phase. Far away, lines blend into an even tone. */
float cut(float phase, float width) {
  float distance = abs(fract(phase) - 0.5) * 2.0;
  float blur = fwidth(phase) * 2.0;
  float line = clamp((width - distance) / max(blur, 0.001) + 0.5, 0.0, 1.0);
  // Without this, the emptiest spots would keep a hairline.
  line *= smoothstep(0.0, 0.05, width);
  return mix(line, width, smoothstep(0.7, 1.6, blur));
}

vec4 readFace(vec2 point) {
  vec2 at = (point - FACE_BOX.xy) / FACE_BOX.zw;
  vec4 face = texture2D(uFace, at);
  vec2 inside = step(vec2(0), at) * step(at, vec2(1));
  face.a *= inside.x * inside.y;
  return face;
}

/** Cuts the portrait in lines that swell with the shadows. */
float engrave(vec2 point, vec4 face) {
  float dark = 1.0 - face.r;
  // Rounded forms bend the lines around them.
  float form = face.g * 5.5;
  float first = length(point - vec2(820.0, 2300.0)) / 5.6 + form;
  float second = dot(point, vec2(0.86, 0.51)) / 6.0 - form * 0.8;
  float third = dot(point, vec2(0.95, -0.31)) / 6.6 + form * 0.4;
  float lines = cut(first, smoothstep(0.05, 0.95, dark) * 0.92 * face.a);
  lines = max(lines, cut(second, smoothstep(0.42, 1.0, dark) * 0.78 * face.a));
  return max(lines, cut(third, smoothstep(0.7, 1.0, dark) * 0.7 * face.a));
}

void main() {
  bool isFront = gl_FrontFacing;
  vec2 flipped = vec2(1.0 - vUv.x, vUv.y);
  vec3 normal = normalize(vNormal) * (isFront ? 1.0 : -1.0);
  vec3 eye = normalize(-vPosition);
  // Units with the origin at the top left of the front.
  vec2 point = vec2(vUv.x, 1.0 - vUv.y) * SIZE;

  vec4 face = readFace(point);
  float cutLines = engrave(point, face);

  vec3 frontPrint = texture2D(uFrontPrint, vUv).rgb;
  // The background stops short of the portrait, so it stands out.
  frontPrint = mix(frontPrint, vec3(1.0), face.a * 0.9);
  vec3 frontInk = texture2D(uFrontInk, vUv).rgb;
  frontInk.r = max(frontInk.r, cutLines);
  vec3 backPrint = texture2D(uBackPrint, flipped).rgb;
  vec3 backInk = texture2D(uBackInk, flipped).rgb;

  vec3 print = isFront ? frontPrint : backPrint;
  vec3 ink = isFront ? frontInk : backInk;

  // Pressed ink stands a little above the paper.
  vec2 nudge = vec2(-0.0005, 0.001);
  float raised = isFront
    ? texture2D(uFrontInk, vUv + nudge).r - texture2D(uFrontInk, vUv - nudge).r
    : texture2D(uBackInk, flipped + nudge).r -
      texture2D(uBackInk, flipped - nudge).r;

  float grain = noise(point * 0.55) * 0.5 + noise(point * vec2(0.16, 0.5)) * 0.5;
  vec3 paper = vec3(0.985, 0.972, 0.94) * (0.965 + 0.05 * grain);

  vec3 toLight = normalize(vec3(-0.45, 0.65, 0.9));
  float light = 0.74 + 0.34 * max(0.0, dot(normal, toLight));
  vec3 halfway = normalize(toLight + eye);
  float shine = pow(max(0.0, dot(normal, halfway)), 26.0);
  // Which way the note leans is what makes ink and foil change.
  float lean = normal.x * 1.5 + normal.y * 1.1 + vPosition.x * 0.22;

  // Daylight
  vec3 day = paper * print;
  day = mix(day, uDark, ink.r * 0.94);
  float flakes = hash(floor(point * 0.9));
  float turn = smoothstep(-0.35, 0.35, lean + (flakes - 0.5) * 0.12);
  vec3 shifting = mix(uShiftA, uShiftB, turn);
  shifting += (0.1 + 0.5 * flakes * flakes) * shine;
  day = mix(day, shifting, ink.g);
  day *= light;
  day += raised * 0.1 * (1.0 - ink.r * 0.5);

  // The foil: stripes of tiny ruled mirrors, each at its own angle.
  vec2 tile = vec2(point.x - 1926.0, mod(point.y, 140.0) - 70.0);
  float diamond = abs(tile.x) / 40.0 + abs(tile.y) / 62.0;
  float facet = step(diamond, 1.0) * (1.0 + step(diamond, 0.55));
  float ruled = lean * (2.2 + facet * 1.3) + diamond * 0.35 +
    point.y * 0.0009 * (1.0 - facet);
  float mirror = 0.5 + 0.5 * sin(lean * 9.0 + point.y * 0.006 + facet * 2.1);
  vec3 foil = mix(vec3(0.62, 0.65, 0.7), vec3(0.97), mirror);
  foil = mix(foil, rainbow(ruled) * (0.7 + 0.45 * mirror), 0.4);
  day = mix(day, foil, ink.b);

  // Some of the background glows too, but the paper stays dark.
  float palest = min(print.r, min(print.g, print.b));
  float strongest = max(print.r, max(print.g, print.b));
  float covered = 1.0 - palest;
  vec3 fluorescent = (print - palest) / max(0.05, strongest - palest);
  vec3 uv = vec3(0.1, 0.065, 0.22) * (0.8 + 0.4 * grain);
  uv += (fluorescent * 0.62 + vec3(0.12, 0.05, 0.3)) * covered;
  uv *= 1.0 - 0.85 * max(ink.r, max(ink.g, ink.b));
  vec3 glow = texture2D(uGlow, vUv).rgb;
  uv += glow * (isFront ? 1.0 : 0.16);

  gl_FragColor = vec4(mix(day, uv, uLamp), 1.0);
}
`;

export const SHADOW_VERTEX = /* glsl */ `
varying vec2 vPoint;

void main() {
  vPoint = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const SHADOW_FRAGMENT = /* glsl */ `
uniform float uOpacity;
uniform float uSqueeze;
varying vec2 vPoint;

void main() {
  vec2 size = vec2(uSqueeze, 0.45);
  vec2 away = abs(vPoint) - size;
  float distance = length(max(away, 0.0)) + min(max(away.x, away.y), 0.0);
  float shade = 1.0 - smoothstep(-0.1, 0.1, distance);
  gl_FragColor = vec4(0.0, 0.0, 0.0, shade * shade * uOpacity);
}
`;
