import { COLOR_COUNT, type Flock } from "./flock";
import { COLORINGS, type Settings } from "./settings";
import * as shaders from "./shaders";

const BACKGROUND = [0x10, 0x14, 0x0f].map((channel) => channel / 255);
const PALETTE = [
  [92, 220, 255],
  [100, 255, 190],
  [218, 255, 92],
  [255, 181, 83],
  [255, 112, 154],
  [196, 142, 255],
].flatMap((color) => color.map((channel) => channel / 255));

const MAX_PIXEL_RATIO = 2;
/** x, y, last x, last y, vx, vy, size, and color. */
const STRIDE = 8;
const FLOAT_BYTES = 4;
const HAWK_SIZE = 15;
const TRAIL_WIDTH = 5;
const WALL_WIDTH = 9;

type Uniform = number | number[];

function createProgram(
  gl: WebGL2RenderingContext,
  vertex: string,
  fragment: string,
) {
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const logs = gl.getAttachedShaders(program)!.map(gl.getShaderInfoLog, gl);
    throw new Error([gl.getProgramInfoLog(program), ...logs].join("\n"));
  }

  /** Switches to this program and sets its uniforms. */
  return (uniforms: Record<string, Uniform>) => {
    gl.useProgram(program);
    for (const [name, value] of Object.entries(uniforms)) {
      const location = gl.getUniformLocation(program, name);
      if (name === "coloring") gl.uniform1i(location, value as number);
      else if (typeof value === "number") gl.uniform1f(location, value);
      else if (value.length === 2) gl.uniform2fv(location, value);
      else gl.uniform3fv(location, value);
    }
  };
}

const createPrograms = (gl: WebGL2RenderingContext) => ({
  boids: createProgram(gl, shaders.BOID_VERTEX, shaders.BOID_FRAGMENT),
  trails: createProgram(gl, shaders.TRAIL_VERTEX, shaders.TRAIL_FRAGMENT),
  walls: createProgram(gl, shaders.WALL_VERTEX, shaders.WALL_FRAGMENT),
  fade: createProgram(gl, shaders.COVER_VERTEX, shaders.FADE_FRAGMENT),
  show: createProgram(gl, shaders.COVER_VERTEX, shaders.SHOW_FRAGMENT),
});

type Layer = { texture: WebGLTexture; framebuffer: WebGLFramebuffer };

export class Painter {
  private gl: WebGL2RenderingContext;
  private programs: ReturnType<typeof createPrograms>;
  private boidArray: WebGLVertexArrayObject;
  private boidBuffer: WebGLBuffer;
  private wallArray: WebGLVertexArrayObject;
  private wallBuffer: WebGLBuffer;
  private data = new Float32Array(0);
  /** Trails live here. One layer is read while the other is written. */
  private paint?: { read: Layer; write: Layer };
  private hasSoftPaint: boolean;

  constructor(private canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl2", { alpha: false });
    if (!gl) throw new Error("WebGL 2 is unavailable.");
    this.gl = gl;
    this.programs = createPrograms(gl);
    this.hasSoftPaint = Boolean(
      gl.getExtension("EXT_color_buffer_float") ??
      gl.getExtension("EXT_color_buffer_half_float"),
    );
    this.boidArray = gl.createVertexArray();
    this.boidBuffer = gl.createBuffer();
    this.describe(this.boidArray, this.boidBuffer, 2);
    this.wallArray = gl.createVertexArray();
    this.wallBuffer = gl.createBuffer();
    this.describe(this.wallArray, this.wallBuffer, 1);
    gl.clearColor(BACKGROUND[0], BACKGROUND[1], BACKGROUND[2], 1);
    gl.enable(gl.BLEND);
  }

  resize() {
    const { canvas } = this;
    const pixelRatio = Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO);
    canvas.width = canvas.clientWidth * pixelRatio;
    canvas.height = canvas.clientHeight * pixelRatio;
    this.dropPaint();
  }

  /** `time` is how much passed since the last draw, or 0 while paused. */
  draw(flock: Flock, settings: Settings, time: number) {
    const { gl, canvas, programs } = this;
    const { rules, coloring, hasTrails } = settings;
    const screen = [canvas.clientWidth, canvas.clientHeight];
    const colors = {
      screen,
      coloring: COLORINGS.indexOf(coloring),
      palette: PALETTE,
      speeds: [rules.minSpeed, rules.maxSpeed],
    };
    const count = this.upload(flock, settings.hasHawk);

    if (!hasTrails) this.dropPaint();
    else if (time > 0) {
      this.fade(time);
      // Additive, so busy lanes light up.
      gl.blendFunc(gl.ONE, gl.ONE);
      // Big flocks would burn everything white.
      const strength = 0.55 * Math.min(1, 1000 / count) ** 0.6;
      programs.trails({ ...colors, width: TRAIL_WIDTH, strength });
      gl.bindVertexArray(this.boidArray);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (this.paint) {
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.bindTexture(gl.TEXTURE_2D, this.paint.read.texture);
      programs.show({});
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    this.drawWalls(flock, screen);
    programs.boids(colors);
    gl.bindVertexArray(this.boidArray);
    gl.drawArraysInstanced(gl.TRIANGLE_FAN, 0, 4, count);
  }

  /** WebGL clears the canvas between frames, so draw right before reading. */
  capture(flock: Flock, settings: Settings) {
    this.draw(flock, settings, 0);
    return this.canvas.toDataURL("image/png");
  }

  private upload({ hawk, ...flock }: Flock, hasHawk: boolean) {
    const { gl } = this;
    const { x, y, lastX, lastY, vx, vy, size, color } = flock;
    const count = flock.count + (hasHawk ? 1 : 0);
    if (this.data.length < count * STRIDE) {
      this.data = new Float32Array(count * STRIDE);
    }
    const { data } = this;
    for (let i = 0; i < flock.count; i++) {
      const start = i * STRIDE;
      data[start] = x[i];
      data[start + 1] = y[i];
      data[start + 2] = lastX[i];
      data[start + 3] = lastY[i];
      data[start + 4] = vx[i];
      data[start + 5] = vy[i];
      data[start + 6] = size[i];
      data[start + 7] = color[i];
    }
    if (hasHawk) {
      const { lastX: fromX, lastY: fromY } = hawk;
      data.set(
        [
          hawk.x,
          hawk.y,
          fromX,
          fromY,
          hawk.vx,
          hawk.vy,
          HAWK_SIZE,
          COLOR_COUNT,
        ],
        flock.count * STRIDE,
      );
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.boidBuffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      data.subarray(0, count * STRIDE),
      gl.STREAM_DRAW,
    );
    return count;
  }

  private drawWalls({ walls }: Flock, screen: number[]) {
    const { gl } = this;
    const count = walls.segments.length;
    if (count === 0) return;
    const points = walls.segments.flat().flatMap(({ x, y }) => [x, y]);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.wallBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STREAM_DRAW);
    this.programs.walls({ screen, width: WALL_WIDTH });
    gl.bindVertexArray(this.wallArray);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
  }

  private fade(time: number) {
    const { gl } = this;
    this.paint ??= { read: this.createLayer(), write: this.createLayer() };
    const { read, write } = this.paint;
    gl.bindFramebuffer(gl.FRAMEBUFFER, write.framebuffer);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.blendFunc(gl.ONE, gl.ZERO);
    gl.bindTexture(gl.TEXTURE_2D, read.texture);
    this.programs.fade({ time });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    this.paint = { read: write, write: read };
  }

  private createLayer(): Layer {
    const { gl, canvas } = this;
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    const format = this.hasSoftPaint ? gl.RGBA16F : gl.RGBA8;
    gl.texStorage2D(gl.TEXTURE_2D, 1, format, canvas.width, canvas.height);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    const framebuffer = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.COLOR_ATTACHMENT0,
      gl.TEXTURE_2D,
      texture,
      0,
    );
    return { texture, framebuffer };
  }

  private dropPaint() {
    if (!this.paint) return;
    for (const { texture, framebuffer } of Object.values(this.paint)) {
      this.gl.deleteTexture(texture);
      this.gl.deleteFramebuffer(framebuffer);
    }
    this.paint = undefined;
  }

  /** One instance per boid or wall, in vectors of four. */
  private describe(
    array: WebGLVertexArrayObject,
    buffer: WebGLBuffer,
    vectors: number,
  ) {
    const { gl } = this;
    const vectorBytes = 4 * FLOAT_BYTES;
    gl.bindVertexArray(array);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    for (let index = 0; index < vectors; index++) {
      gl.enableVertexAttribArray(index);
      gl.vertexAttribPointer(
        index,
        4,
        gl.FLOAT,
        false,
        vectors * vectorBytes,
        index * vectorBytes,
      );
      gl.vertexAttribDivisor(index, 1);
    }
  }
}
