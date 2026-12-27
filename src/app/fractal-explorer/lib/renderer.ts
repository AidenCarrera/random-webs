import { getHeadStart, type Orbit } from "./orbit";
import { PALETTES, toRgb, type PaletteName } from "./palettes";
import { FRAGMENT_SHADER, ORBIT_COLUMNS, VERTEX_SHADER } from "./shader";
import {
  findOrbit,
  getDifference,
  getMaxSteps,
  getPixelSize,
  type View,
} from "./view";

const SMOOTH_PASSES = 4;
/** How much the zoom can change before it takes a new orbit. */
const ORBIT_RANGE = 5;

const UNIFORMS = [
  "zeroAt",
  "orbitLength",
  "maxSteps",
  "headStart",
  "growth",
  "isJulia",
  "offset",
  "pixel",
  "side",
  "colors",
  "bands",
  "shift",
  "relief",
  "darkness",
] as const;

type Style = {
  palette: PaletteName;
  /** How often the colors repeat. */
  bands: number;
  shift: number;
  relief: number;
  /** How dark it gets away from the edge. */
  darkness: number;
  /** Multiplies how many steps each pixel gets. */
  detail: number;
};

function createProgram(gl: WebGL2RenderingContext) {
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX_SHADER],
    [gl.FRAGMENT_SHADER, FRAGMENT_SHADER],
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
  return program;
}

/** Where each pass samples within a pixel, spread out evenly (R2 sequence). */
const getJitter = (index: number) => [
  ((0.5 + index * 0.7548776662) % 1) - 0.5,
  ((0.5 + index * 0.5698402909) % 1) - 0.5,
];

/** Draws one view, sharper with every pass over the same one. */
export class Renderer {
  private gl: WebGL2RenderingContext;
  private uniforms: Record<
    (typeof UNIFORMS)[number],
    WebGLUniformLocation | null
  >;
  private total: WebGLRenderbuffer | null = null;
  private framebuffer: WebGLFramebuffer | null = null;
  private orbit?: Orbit;
  private orbitView?: View;
  private orbitDetail = 0;
  private scale = 1;
  private shown?: { view: View; style: Style };
  passes = 0;

  constructor(private canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: false });
    if (!gl) throw new Error("WebGL 2 is unavailable.");
    if (!gl.getExtension("EXT_color_buffer_float")) {
      throw new Error("This GPU can't draw into float textures.");
    }
    this.gl = gl;

    const program = createProgram(gl);
    gl.useProgram(program);
    this.uniforms = Object.fromEntries(
      UNIFORMS.map((name) => [name, gl.getUniformLocation(program, name)]),
    ) as typeof this.uniforms;
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  }

  /** The next pass starts over instead of adding to the last ones. */
  restart() {
    this.passes = 0;
  }

  /** At a scale below 1 it draws fewer pixels and stretches them. */
  render(view: View, style: Style, scale = 1) {
    const { gl, canvas, uniforms } = this;
    this.fit();
    // Passes of different sizes would leave a ghost.
    if (scale !== this.scale) this.restart();
    this.scale = scale;
    this.shown = { view, style };
    const width = Math.ceil(canvas.width * scale);
    const height = Math.ceil(canvas.height * scale);
    const maxSteps = getMaxSteps(view.zoom, style.detail);
    const orbit = this.getOrbit(view, style.detail);
    const pixel = getPixelSize(view.zoom, canvas) / scale;
    const difference = getDifference(view.center, orbit.origin);
    const jitter = getJitter(this.passes);
    const { steps, growth } = getHeadStart(
      orbit,
      Math.hypot(difference.x, difference.y) +
        Math.hypot(width, height) * pixel,
    );

    gl.uniform1i(uniforms.zeroAt, orbit.zeroAt);
    gl.uniform1i(uniforms.orbitLength, orbit.points.length / 2);
    gl.uniform1i(uniforms.maxSteps, maxSteps);
    gl.uniform1i(uniforms.headStart, steps);
    gl.uniform2f(uniforms.growth, growth.x, growth.y);
    gl.uniform1i(uniforms.isJulia, view.seed ? 1 : 0);
    gl.uniform2f(
      uniforms.offset,
      difference.x / pixel - width / 2 + jitter[0],
      difference.y / pixel - height / 2 + jitter[1],
    );
    gl.uniform1f(uniforms.pixel, pixel);
    gl.uniform1f(uniforms.side, Math.min(width, height));
    gl.uniform3fv(uniforms.colors, PALETTES[style.palette].flatMap(toRgb));
    gl.uniform1f(uniforms.bands, style.bands);
    gl.uniform1f(uniforms.shift, style.shift);
    gl.uniform1f(uniforms.relief, style.relief);
    gl.uniform1f(uniforms.darkness, style.darkness);

    // Every pass counts for its share, so they add up to an average.
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.framebuffer);
    gl.viewport(0, 0, width, height);
    gl.enable(gl.BLEND);
    gl.blendColor(0, 0, 0, 1 / ++this.passes);
    gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.framebuffer);
    gl.blitFramebuffer(
      0,
      0,
      width,
      height,
      0,
      0,
      canvas.width,
      canvas.height,
      gl.COLOR_BUFFER_BIT,
      gl.LINEAR,
    );
  }

  /** Draws several passes at once, for views that don't stay on screen. */
  renderSmoothly(view: View, style: Style) {
    this.restart();
    for (let pass = 0; pass < SMOOTH_PASSES; pass++) this.render(view, style);
  }

  /** WebGL clears the canvas between frames, so draw right before reading. */
  capture() {
    const { view, style } = this.shown!;
    do this.render(view, style);
    while (this.passes < SMOOTH_PASSES);
    return this.canvas.toDataURL("image/png");
  }

  /** The page can outlive the canvas by a long time, memory and all. */
  dispose() {
    this.gl.deleteRenderbuffer(this.total);
    this.total = null;
  }

  private fit() {
    const { gl, canvas } = this;
    const ratio = Math.min(2, window.devicePixelRatio);
    // A canvas that isn't on the page keeps the size it was given.
    const width = Math.round(canvas.clientWidth * ratio) || canvas.width;
    const height = Math.round(canvas.clientHeight * ratio) || canvas.height;
    if (this.total && canvas.width === width && canvas.height === height)
      return;
    canvas.width = width;
    canvas.height = height;
    gl.deleteRenderbuffer(this.total);
    this.total = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, this.total);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA16F, width, height);
    this.framebuffer ??= gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.framebuffer);
    gl.framebufferRenderbuffer(
      gl.FRAMEBUFFER,
      gl.COLOR_ATTACHMENT0,
      gl.RENDERBUFFER,
      this.total,
    );
    this.passes = 0;
  }

  /** Reuses the last orbit while it is still close to what is on screen. */
  private getOrbit(view: View, detail: number): Orbit {
    const { orbit, orbitView, orbitDetail, canvas } = this;
    const isSameSet = orbitView?.seed === view.seed && orbitDetail === detail;
    if (orbit && orbitView && isSameSet) {
      const { x, y } = getDifference(view.center, orbit.origin);
      const reach = getPixelSize(view.zoom, canvas) * canvas.width;
      const change = view.zoom / orbitView.zoom;
      const isClose = change > 1 / ORBIT_RANGE && change < ORBIT_RANGE;
      if (Math.hypot(x, y) < reach && isClose) return orbit;
    }
    // Long enough for the deepest view that it's going to be used for.
    const maxSteps = getMaxSteps(view.zoom * ORBIT_RANGE, detail);
    const guess = isSameSet ? orbit : undefined;
    this.orbit = findOrbit(view, canvas, maxSteps, guess);
    this.orbitView = view;
    this.orbitDetail = detail;
    this.uploadOrbit(this.orbit);
    return this.orbit;
  }

  private uploadOrbit({ points }: Orbit) {
    const { gl } = this;
    const rows = Math.ceil(points.length / 2 / ORBIT_COLUMNS);
    const padded = new Float32Array(rows * ORBIT_COLUMNS * 2);
    padded.set(points);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RG32F,
      ORBIT_COLUMNS,
      rows,
      0,
      gl.RG,
      gl.FLOAT,
      padded,
    );
  }
}
