import { dot, type Vec3 } from "./solids";

/** Paint only gets this thick, so scanning a wall twice doesn't use it up. */
const POINTS_PER_CELL = 3;
const CELLS_PER_METER = 30;
const CELL_COUNT = 2 ** 23;
const MAX_SPARKS = 12_000;
const MAX_SHADOWS = 1000;
const FRESH: Vec3 = [190, 200, 210];
const FLOATS_PER_POINT = 5;
const BYTES_PER_POINT = FLOATS_PER_POINT * 4;
/** From the bottom of the screen to the top, in radians. */
export const FIELD_OF_VIEW = 1.05;
const ZOOM = 1 / Math.tan(FIELD_OF_VIEW / 2);
const BACKGROUND: Vec3 = [0.016, 0.012, 0.02];
/** How far the light of a found beacon reaches, in meters. */
const LAMP_RANGE = 11;
/** How fast it gets there, in meters per second. */
export const LAMP_SPEED = 9;
const MAX_LAMPS = 4;
const NEAR = 0.08;
const FAR = 120;
const MAX_PIXEL_RATIO = 2;
/** As a share of the distance. Less than a meter, even across the building. */
const WALL_SETBACK = 0.02;

const VERTEX_SHADER = `#version 300 es
uniform mat4 view;
uniform float time;
uniform float pointScale; // The height of the screen in pixels.
uniform float height; // 0 on the ground, 1 when looking down from above.
uniform float reach; // How far away paint can still be seen.
uniform bool isShadow;
uniform vec4 lamps[${MAX_LAMPS}]; // Where found beacons are, and since when.
in vec3 position;
in vec4 color; // Its alpha is 0 for ceilings.
in float born; // For shadows, their radius.
out vec3 light;

void main() {
  gl_Position = view * vec4(position, 1);
  float distance = gl_Position.w;
  if (isShadow) {
    light = vec3(${BACKGROUND});
    gl_PointSize = pointScale * born * ${ZOOM} / distance;
    return;
  }

  float age = time - born;

  // Fresh paint is bright, then settles into its color.
  float flash = exp(-age * 4.0);
  float haze = mix(exp(-distance * 0.035), 1.0, height);
  light = mix(color.rgb * haze, vec3(1), flash * 0.75);
  light *= 1.0 - smoothstep(reach * 0.5, reach, distance);

  float glow = 0.0;
  float wave = 0.0;
  for (int i = 0; i < ${MAX_LAMPS}; i++) {
    float gap = length(position - lamps[i].xyz);
    float front = max(0.0, time - lamps[i].w) * ${LAMP_SPEED}.0;
    float near = 1.0 - smoothstep(0.0, ${LAMP_RANGE}.0, gap);
    glow = max(glow, near * smoothstep(gap, gap + 4.0, front));
    // A bright front rolls outward, and gets weaker on the way.
    float edge = 1.0 - smoothstep(0.0, 3.0, abs(gap - front));
    wave = max(wave, edge * exp(-front * 0.09) * step(0.01, front));
  }
  light = mix(light * (1.0 + 1.6 * glow), vec3(1), wave * 0.8);

  float size = mix(0.012, 0.055, height) / distance;
  gl_PointSize = pointScale * clamp(size, 0.0026, 0.0075) * (1.0 + flash * 0.6);

  // Paint shows up when the pulse gets there. Ceilings make way for the map.
  bool isHidden = age < 0.0 || color.a < height - 0.02 || distance > reach;
  if (isHidden) gl_Position = vec4(2, 2, 2, 1);
}`;

const FRAGMENT_SHADER = `#version 300 es
precision mediump float;
in vec3 light;
out vec4 color;

void main() {
  if (distance(gl_PointCoord, vec2(0.5)) > 0.5) discard;
  color = vec4(light, 1);
}`;

const WALL_VERTEX_SHADER = `#version 300 es
uniform mat4 view;
uniform float height;
in vec3 position;

void main() {
  // The walls sink into the ground to make way for the map.
  gl_Position = view * vec4(position.xy, position.z * (1.0 - height), 1);
  // Pushes them back by ${WALL_SETBACK * 100}%, or they'd cover their own paint.
  gl_Position.z += ${(2 * NEAR * WALL_SETBACK).toFixed(5)};
}`;

const WALL_FRAGMENT_SHADER = `#version 300 es
precision mediump float;
out vec4 color;

void main() {
  color = vec4(${BACKGROUND}, 1);
}`;

export type Camera = { eye: Vec3; forward: Vec3 };

function hashCell([x, y, z]: Vec3) {
  const column = Math.floor(x * CELLS_PER_METER);
  const row = Math.floor(y * CELLS_PER_METER);
  const level = Math.floor(z * CELLS_PER_METER);
  const hash =
    Math.imul(column, 73856093) ^
    Math.imul(row, 19349663) ^
    Math.imul(level, 83492791);
  return hash & (CELL_COUNT - 1);
}

export const normalize = ([x, y, z]: Vec3): Vec3 => {
  const length = Math.hypot(x, y, z);
  return [x / length, y / length, z / length];
};

/** What's to the right and above, when looking somewhere with a level head. */
export function getScreenAxes([x, y, z]: Vec3) {
  const right = normalize([-y, x, 0]);
  const up: Vec3 = [-z * right[1], z * right[0], x * right[1] - y * right[0]];
  return { right, up };
}

/** The matrix that puts a point in the building on the screen. */
function createView({ eye, forward }: Camera, aspect: number) {
  const { right, up } = getScreenAxes(forward);
  const depthScale = (FAR + NEAR) / (FAR - NEAR);
  const rows = [
    { axis: right, scale: ZOOM / aspect, shift: 0 },
    { axis: up, scale: ZOOM, shift: 0 },
    {
      axis: forward,
      scale: depthScale,
      shift: (-2 * FAR * NEAR) / (FAR - NEAR),
    },
    { axis: forward, scale: 1, shift: 0 },
  ];
  return [0, 1, 2, 3].flatMap((column) =>
    rows.map(({ axis, scale, shift }) =>
      column < 3 ? axis[column] * scale : -dot(axis, eye) * scale + shift,
    ),
  );
}

function createProgram(
  gl: WebGL2RenderingContext,
  vertexShader: string,
  fragmentShader: string,
) {
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertexShader],
    [gl.FRAGMENT_SHADER, fragmentShader],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(program) ?? "Shader failed.");
  }
  return program;
}

/** Points in memory and on the graphics card. The oldest make way for new ones. */
class PointBuffer {
  count = 0;
  private next = 0;
  private uploaded = 0;
  private floats: Float32Array;
  private colors: Uint8Array;
  private buffer: WebGLBuffer;
  private layout: WebGLVertexArrayObject;

  constructor(
    private gl: WebGL2RenderingContext,
    program: WebGLProgram,
    readonly capacity: number,
  ) {
    this.floats = new Float32Array(capacity * FLOATS_PER_POINT);
    this.colors = new Uint8Array(this.floats.buffer);
    this.buffer = gl.createBuffer();
    this.layout = gl.createVertexArray();
    gl.bindVertexArray(this.layout);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.floats.byteLength, gl.DYNAMIC_DRAW);

    for (const [name, size, type, offset] of [
      ["position", 3, gl.FLOAT, 0],
      ["color", 4, gl.UNSIGNED_BYTE, 12],
      ["born", 1, gl.FLOAT, 16],
    ] as const) {
      const location = gl.getAttribLocation(program, name);
      gl.enableVertexAttribArray(location);
      const isColor = type === gl.UNSIGNED_BYTE;
      gl.vertexAttribPointer(
        location,
        size,
        type,
        isColor,
        BYTES_PER_POINT,
        offset,
      );
    }
  }

  add([x, y, z]: Vec3, [red, green, blue]: Vec3, alpha: number, born: number) {
    const start = this.next * FLOATS_PER_POINT;
    this.floats[start] = x;
    this.floats[start + 1] = y;
    this.floats[start + 2] = z;
    this.floats[start + 4] = born;
    this.colors.set([red, green, blue, alpha], start * 4 + 12);
    this.next = (this.next + 1) % this.capacity;
    this.count = Math.min(this.capacity, this.count + 1);
  }

  clear() {
    this.count = 0;
    this.next = 0;
    this.uploaded = 0;
  }

  private upload(from: number, to: number) {
    this.gl.bufferSubData(
      this.gl.ARRAY_BUFFER,
      from * BYTES_PER_POINT,
      this.floats,
      from * FLOATS_PER_POINT,
      (to - from) * FLOATS_PER_POINT,
    );
  }

  /** Sends only the new points, which can wrap around to the start. */
  draw() {
    const { gl, uploaded, next } = this;
    gl.bindVertexArray(this.layout);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    if (next < uploaded) this.upload(uploaded, this.capacity);
    if (next !== uploaded) this.upload(next < uploaded ? 0 : uploaded, next);
    this.uploaded = next;
    gl.drawArrays(gl.POINTS, 0, this.count);
  }
}

/** Walls as dark as the background, which hide the rooms behind them. */
class Walls {
  private count = 0;
  private program: WebGLProgram;
  private buffer: WebGLBuffer;
  private layout: WebGLVertexArrayObject;

  constructor(private gl: WebGL2RenderingContext) {
    this.program = createProgram(gl, WALL_VERTEX_SHADER, WALL_FRAGMENT_SHADER);
    this.buffer = gl.createBuffer();
    this.layout = gl.createVertexArray();
    gl.bindVertexArray(this.layout);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    const location = gl.getAttribLocation(this.program, "position");
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, 3, gl.FLOAT, false, 0, 0);
  }

  set(corners: Float32Array<ArrayBuffer>) {
    const { gl } = this;
    this.count = corners.length / 3;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, corners, gl.STATIC_DRAW);
  }

  draw(view: number[], height: number) {
    const { gl, program } = this;
    gl.useProgram(program);
    gl.uniformMatrix4fv(gl.getUniformLocation(program, "view"), false, view);
    gl.uniform1f(gl.getUniformLocation(program, "height"), height);
    gl.bindVertexArray(this.layout);
    gl.drawArrays(gl.TRIANGLES, 0, this.count);
  }
}

const UNIFORMS = [
  "view",
  "time",
  "pointScale",
  "height",
  "reach",
  "isShadow",
  "lamps",
] as const;

/** Everything that was scanned, as points hanging in the dark. */
export class Cloud {
  private gl: WebGL2RenderingContext;
  private uniforms: Record<
    (typeof UNIFORMS)[number],
    WebGLUniformLocation | null
  >;
  private program: WebGLProgram;
  private walls: Walls;
  private paint: PointBuffer;
  /** Points that are only there for one frame. */
  private sparks: PointBuffer;
  /** Balls as dark as the background, which hide the paint behind them. */
  private shadows: PointBuffer;
  /** How many points are in each small cube of space, more or less. */
  private thickness = new Uint8Array(CELL_COUNT);
  /** The cube that every painted point is in, starting with the oldest. */
  private cells: Uint32Array;
  private nextCell = 0;
  private lamps: number[][] = [];

  constructor(
    private canvas: HTMLCanvasElement,
    maxPoints: number,
  ) {
    const gl = canvas.getContext("webgl2", { alpha: false });
    if (!gl) throw new Error("WebGL 2 is unavailable.");
    this.gl = gl;
    const program = createProgram(gl, VERTEX_SHADER, FRAGMENT_SHADER);
    this.program = program;
    this.walls = new Walls(gl);
    this.uniforms = Object.fromEntries(
      UNIFORMS.map((name) => [name, gl.getUniformLocation(program, name)]),
    ) as typeof this.uniforms;

    this.paint = new PointBuffer(gl, program, maxPoints);
    this.cells = new Uint32Array(maxPoints);
    this.sparks = new PointBuffer(gl, program, MAX_SPARKS);
    this.shadows = new PointBuffer(gl, program, MAX_SHADOWS);
    gl.enable(gl.DEPTH_TEST);
  }

  get capacity() {
    return this.paint.capacity;
  }

  /** Makes the paint around a point brighter from now on. */
  addLamp([x, y, z]: Vec3, since: number) {
    this.lamps.push([x, y, z, since]);
  }

  /**
   * Leaves a point for good. `born` can be later, for paint on its way. Paint
   * that's already there sparkles when it's hit again, unless it's quiet.
   */
  add(
    position: Vec3,
    color: Vec3,
    born: number,
    { isCeiling = false, isOnTop = false, isQuiet = false } = {},
  ) {
    const cell = hashCell(position);
    if (this.thickness[cell] >= POINTS_PER_CELL && !isOnTop) {
      if (!isQuiet) this.addSpark(position, FRESH);
      return;
    }
    // Replaces the oldest point once there's no room, so its cube has some.
    const isFull = this.paint.count === this.paint.capacity;
    if (isFull) this.thickness[this.cells[this.nextCell]]--;
    this.cells[this.nextCell] = cell;
    this.nextCell = (this.nextCell + 1) % this.cells.length;
    this.thickness[cell]++;
    this.paint.add(position, color, isCeiling ? 0 : 255, born);
  }

  addSpark(position: Vec3, color: Vec3) {
    if (this.sparks.count === MAX_SPARKS) return;
    // Old enough to be past the flash of fresh paint.
    this.sparks.add(position, color, 255, -100);
  }

  /** Three corners for every triangle, or nothing to take the walls away. */
  setWalls(corners: Float32Array<ArrayBuffer>) {
    this.walls.set(corners);
  }

  addShadow(center: Vec3, radius: number) {
    this.shadows.add(center, [0, 0, 0], 255, radius);
  }

  clear() {
    this.paint.clear();
    this.thickness.fill(0);
    this.nextCell = 0;
    this.lamps = [];
  }

  draw(camera: Camera, time: number, height: number, reach = FAR * 2) {
    const { gl, canvas, uniforms } = this;
    const ratio = Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO);
    const canvasWidth = Math.round(canvas.clientWidth * ratio);
    const canvasHeight = Math.round(canvas.clientHeight * ratio);
    if (canvas.width !== canvasWidth || canvas.height !== canvasHeight) {
      canvas.width = canvasWidth;
      canvas.height = canvasHeight;
      gl.viewport(0, 0, canvasWidth, canvasHeight);
    }

    gl.clearColor(...BACKGROUND, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const view = createView(camera, canvasWidth / canvasHeight);
    this.walls.draw(view, height);

    gl.useProgram(this.program);
    gl.uniformMatrix4fv(uniforms.view, false, view);
    gl.uniform1f(uniforms.time, time);
    gl.uniform1f(uniforms.pointScale, canvasHeight);
    gl.uniform1f(uniforms.height, height);
    gl.uniform1f(uniforms.reach, reach);
    // The rest are never switched on.
    const lamps = Array.from(
      { length: MAX_LAMPS },
      (_, index) => this.lamps[index] ?? [0, 0, 0, 1e9],
    );
    gl.uniform4fv(uniforms.lamps, lamps.flat());
    gl.uniform1i(uniforms.isShadow, 1);
    this.shadows.draw();
    this.shadows.clear();
    gl.uniform1i(uniforms.isShadow, 0);
    this.paint.draw();
    this.sparks.draw();
    this.sparks.clear();
  }
}
