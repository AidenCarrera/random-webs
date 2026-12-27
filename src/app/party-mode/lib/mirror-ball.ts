const VERTEX_SHADER = `#version 300 es
void main() {
  // One triangle that covers the whole canvas.
  vec2 corner = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(corner * 2.0 - 1.0, 0, 1);
}`;

const FRAGMENT_SHADER = `#version 300 es
precision highp float;

const float PI = 3.14159265;

uniform vec2 size; // In CSS pixels, like every other length here.
uniform float pixelRatio;
uniform float time;
uniform float drop; // 0 while the ball is out of sight, 1 once it hangs.
out vec4 color;

struct Tile {
  vec3 facing;
  vec2 position; // Within the tile, from -0.5 to 0.5.
  float id; // Random, from 0 to 1.
};

/** Finds the mirror tile that covers this direction on a turning ball. */
Tile findTile(vec3 direction, float rows) {
  float turn = time * 0.06;
  float height = (asin(clamp(direction.y, -1.0, 1.0)) / PI + 0.5) * rows;
  float row = floor(height);
  float latitude = ((row + 0.5) / rows - 0.5) * PI;

  float columns = max(4.0, round(2.0 * rows * cos(latitude)));
  float around = atan(direction.x, direction.z) / (2.0 * PI) + turn;
  float place = fract(around) * columns;
  float column = floor(place);
  float longitude = ((column + 0.5) / columns - turn) * 2.0 * PI;

  return Tile(
    vec3(sin(longitude) * cos(latitude), sin(latitude), cos(longitude) * cos(latitude)),
    vec2(place - column, height - row) - 0.5,
    fract(sin(column * 127.1 + row * 311.7) * 43758.5)
  );
}

vec3 tint(float id) {
  return 0.68 + 0.32 * cos(2.0 * PI * (id + vec3(0.0, 0.33, 0.67)));
}

/** What a mirror sees in this direction: a dim room with colored lamps. */
vec3 room(vec3 direction) {
  vec3 light = mix(vec3(0.06, 0.04, 0.12), vec3(0.6, 0.55, 0.78), direction.y * 0.5 + 0.5);
  light += vec3(1.0, 0.95, 0.9) * 2.4 * pow(max(0.0, dot(direction, normalize(vec3(-0.5, 0.7, 0.6)))), 18.0);
  light += vec3(1.0, 0.25, 0.65) * 1.5 * pow(max(0.0, dot(direction, normalize(vec3(0.9, 0.1, 0.4)))), 10.0);
  light += vec3(0.2, 0.75, 1.0) * 1.5 * pow(max(0.0, dot(direction, normalize(vec3(-0.9, -0.3, 0.2)))), 10.0);
  light += vec3(1.0, 0.75, 0.2) * 1.2 * pow(max(0.0, dot(direction, normalize(vec3(0.2, -0.9, 0.5)))), 8.0);
  return light;
}

vec3 mirrorBall(vec2 p) {
  Tile tile = findTile(vec3(p, sqrt(1.0 - dot(p, p))), 17.0);
  // Tiles are glued on slightly crooked, so each catches the light alone.
  vec3 tilt = (fract(tile.id * vec3(7.0, 13.0, 29.0)) - 0.5) * 0.3;
  vec3 facing = normalize(tile.facing + tilt + vec3(tile.position * 0.1, 0));
  vec3 light = room(reflect(vec3(0, 0, -1), facing));

  vec2 border = abs(tile.position);
  float glass = 1.0 - smoothstep(0.4, 0.48, max(border.x, border.y));
  float shade = mix(0.35, 1.0, sqrt(1.0 - dot(p, p)));
  return light * mix(0.12, 1.0, glass) * shade;
}

/** The dots that the ball throws around the room. */
vec3 dots(vec2 p) {
  Tile tile = findTile(normalize(vec3(p, 6.0)), 52.0);
  float isLit = step(0.5, tile.id);
  float dotSize = mix(0.16, 0.3, fract(tile.id * 17.0));
  float shape = 1.0 - smoothstep(dotSize - 0.1, dotSize, length(tile.position));
  return tint(fract(tile.id * 5.0)) * shape * isLit;
}

void main() {
  float radius = clamp(min(size.x, size.y) * 0.1, 44.0, 90.0);
  float hang = mix(-radius * 1.5, max(size.y * 0.2, radius + 24.0), drop);
  vec2 center = vec2(size.x / 2.0, size.y - hang);
  vec2 p = (gl_FragCoord.xy / pixelRatio - center) / radius;
  float edge = length(p);
  float pixel = 1.0 / (radius * pixelRatio);

  // Premultiplied, so light with no alpha adds to the page behind.
  color = vec4(vec3(0.07, 0.02, 0.18), 1) * 0.9 * drop;
  color.rgb += dots(p) * 0.75 * drop;
  color.rgb += vec3(0.5, 0.4, 0.7) * 0.35 * exp(-max(0.0, edge - 1.0) * 1.6) * drop;

  float cord = (1.0 - smoothstep(0.015, 0.025, abs(p.x))) * step(0.0, p.y);
  color = mix(color, vec4(0.75, 0.72, 0.8, 1), cord);
  if (edge < 1.0) {
    float cover = 1.0 - smoothstep(1.0 - 2.0 * pixel, 1.0, edge);
    color = mix(color, vec4(mirrorBall(p * 0.999), 1), cover);
  }
}`;

const MAX_PIXEL_RATIO = 1.5;
const DROP_EASE = 3;
const OUT_OF_SIGHT = 0.004;

type Uniform = "size" | "pixelRatio" | "time" | "drop";

/** Lowers a mirror ball into a darkened room, and lifts it out again. */
export class MirrorBall {
  private gl: WebGL2RenderingContext;
  private program: WebGLProgram;
  private isOn = false;
  private drop = 0;
  private lastTime = 0;
  private animation = 0;

  constructor(private canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl2", { antialias: false });
    if (!gl) throw new Error("WebGL 2 is unavailable.");
    this.gl = gl;

    this.program = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, VERTEX_SHADER],
      [gl.FRAGMENT_SHADER, FRAGMENT_SHADER],
    ] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(this.program, shader);
    }
    gl.linkProgram(this.program);
    if (!gl.getProgramParameter(this.program, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(this.program) ?? "Shader failed.");
    }
    gl.useProgram(this.program);
  }

  show(isOn: boolean) {
    this.isOn = isOn;
    if (this.animation) return;
    this.lastTime = performance.now();
    this.animation = requestAnimationFrame(this.loop);
  }

  stop() {
    cancelAnimationFrame(this.animation);
    this.animation = 0;
  }

  private loop = (time: number) => {
    const seconds = Math.min(0.1, (time - this.lastTime) / 1000);
    this.lastTime = time;
    const target = this.isOn ? 1 : 0;
    this.drop += (target - this.drop) * (1 - Math.exp(-seconds * DROP_EASE));

    const isGone = !this.isOn && this.drop < OUT_OF_SIGHT;
    if (isGone) this.drop = 0;
    this.draw(time / 1000);
    this.animation = isGone ? 0 : requestAnimationFrame(this.loop);
  };

  private draw(time: number) {
    const { gl, canvas } = this;
    const { clientWidth, clientHeight } = canvas;
    const pixelRatio = Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO);
    const width = Math.round(clientWidth * pixelRatio);
    const height = Math.round(clientHeight * pixelRatio);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      gl.viewport(0, 0, width, height);
    }

    const at = (name: Uniform) => gl.getUniformLocation(this.program, name);
    gl.uniform2f(at("size"), clientWidth, clientHeight);
    gl.uniform1f(at("pixelRatio"), pixelRatio);
    gl.uniform1f(at("time"), time);
    gl.uniform1f(at("drop"), this.drop);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
