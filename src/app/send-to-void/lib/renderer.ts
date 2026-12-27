import {
  COVER_VERTEX,
  HOLE_FRAGMENT,
  SCRAP_FRAGMENT,
  SCRAP_VERTEX,
  SHOW_FRAGMENT,
} from "./shaders";
import type { Sheet } from "./sheet";

const SCRAP_NUMBERS = 5;
const FLOAT_BYTES = 4;
const MIN_QUALITY = 0.35;

type Point = { x: number; y: number };

export type Scene = {
  /** Of the hole, in page pixels. */
  center: Point;
  /** Of its shadow. */
  radius: number;
  time: number;
  /** How far around and above the camera is, in radians. */
  turn: number;
  tilt: number;
  /** From 0 to 1, as the hole lights up from what it swallows. */
  flare: number;
  /** Since the message was let go. */
  fallSeconds: number;
  /** Straight in, for people who'd rather not see things spin. */
  isCalm: boolean;
};

type Uniform = number | [number, number];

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
      if (typeof value === "number") gl.uniform1f(location, value);
      else gl.uniform2fv(location, value);
    }
  };
}

/** Draws the hole, and the message that is falling into it. */
export class Renderer {
  private gl: WebGL2RenderingContext;
  private useHole: ReturnType<typeof createProgram>;
  private useShow: ReturnType<typeof createProgram>;
  private useScraps: ReturnType<typeof createProgram>;
  private picture: WebGLTexture;
  private framebuffer: WebGLFramebuffer;
  private pictureSize = { width: 0, height: 0 };
  private sheetTexture: WebGLTexture;
  private scrapArray: WebGLVertexArrayObject;
  private scrapBuffer: WebGLBuffer;
  private sheet: Sheet | null = null;
  private width = 1;
  private height = 1;
  /** Bending light is slow, so the hole gets by with fewer pixels. */
  private quality = 1;

  constructor(readonly canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: false });
    if (!gl) throw new Error("WebGL 2 is unavailable.");
    this.gl = gl;
    this.useHole = createProgram(gl, COVER_VERTEX, HOLE_FRAGMENT);
    this.useShow = createProgram(gl, COVER_VERTEX, SHOW_FRAGMENT);
    this.useScraps = createProgram(gl, SCRAP_VERTEX, SCRAP_FRAGMENT);

    this.picture = this.createTexture();
    this.framebuffer = gl.createFramebuffer();
    this.sheetTexture = this.createTexture();
    this.scrapBuffer = gl.createBuffer();
    this.scrapArray = gl.createVertexArray();
    gl.bindVertexArray(this.scrapArray);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.scrapBuffer);
    for (const [index, size, start] of [
      [0, 2, 0],
      [1, 2, 2],
      [2, 1, 4],
    ]) {
      gl.enableVertexAttribArray(index);
      gl.vertexAttribPointer(
        index,
        size,
        gl.FLOAT,
        false,
        SCRAP_NUMBERS * FLOAT_BYTES,
        start * FLOAT_BYTES,
      );
      gl.vertexAttribDivisor(index, 1);
    }
    gl.bindVertexArray(null);
  }

  /** The size on the page, and how many pixels to draw for each of its own. */
  resize(width: number, height: number, pixelRatio: number) {
    const { canvas, gl } = this;
    this.width = width;
    this.height = height;
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);

    const scale = Math.min(1, 1.25 / pixelRatio) * this.quality;
    this.pictureSize = {
      width: Math.max(1, Math.round(canvas.width * scale)),
      height: Math.max(1, Math.round(canvas.height * scale)),
    };
    gl.bindTexture(gl.TEXTURE_2D, this.picture);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA8,
      this.pictureSize.width,
      this.pictureSize.height,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      null,
    );
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.framebuffer);
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.COLOR_ATTACHMENT0,
      gl.TEXTURE_2D,
      this.picture,
      0,
    );
  }

  /** For devices that can't keep up. Takes effect with the next resize. */
  lowerQuality() {
    this.quality = Math.max(MIN_QUALITY, this.quality * 0.75);
  }

  setSheet(sheet: Sheet | null) {
    this.sheet = sheet;
    if (!sheet) return;
    const { gl } = this;
    gl.bindTexture(gl.TEXTURE_2D, this.sheetTexture);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      sheet.canvas,
    );
    gl.bindBuffer(gl.ARRAY_BUFFER, this.scrapBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, sheet.scraps, gl.STATIC_DRAW);
  }

  draw(scene: Scene) {
    const { gl, canvas, width, height, sheet, pictureSize } = this;
    const { center, radius, tilt } = scene;
    const scale = pictureSize.width / width;

    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.framebuffer);
    gl.viewport(0, 0, pictureSize.width, pictureSize.height);
    this.useHole({
      center: [center.x * scale, (height - center.y) * scale],
      radius: radius * scale,
      time: scene.time,
      view: [scene.turn, tilt],
      flare: scene.flare,
    });
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.bindTexture(gl.TEXTURE_2D, this.picture);
    this.useShow({});
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    if (!sheet) return;
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindTexture(gl.TEXTURE_2D, this.sheetTexture);
    this.useScraps({
      screen: [width, height],
      center: [center.x, center.y],
      radius,
      sheetSize: [sheet.width, sheet.height],
      scrapSize: sheet.scrapSize,
      flatness: Math.max(0.12, Math.abs(Math.sin(tilt))),
      seconds: scene.fallSeconds,
      // The same way around as the disk, seen from above or below.
      swirl: scene.isCalm ? 0 : tilt < 0 ? 1 : -1,
    });
    gl.bindVertexArray(this.scrapArray);
    gl.drawArraysInstanced(
      gl.TRIANGLE_STRIP,
      0,
      4,
      sheet.scraps.length / SCRAP_NUMBERS,
    );
    gl.bindVertexArray(null);
  }

  /** Browsers only allow so many of these at a time. */
  dispose() {
    this.gl.getExtension("WEBGL_lose_context")?.loseContext();
  }

  private createTexture() {
    const { gl } = this;
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return texture;
  }
}
