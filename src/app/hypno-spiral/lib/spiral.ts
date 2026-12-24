import { getColors, SHAPES, type Settings } from "./settings";
import { FRAGMENT_SHADER, MAX_RIPPLES, VERTEX_SHADER } from "./shader";

const MAX_PIXEL_RATIO = 2;
const RIPPLE_SECONDS = 4;
const POINTER_EASE = 7;

const UNIFORMS = [
  "size",
  "pixelRatio",
  "pointer",
  "shape",
  "gap",
  "arms",
  "turn",
  "wave",
  "colors",
  "colorCount",
  "colorScale",
  "colorShift",
  "ripples",
  "rippleCount",
] as const;

type Uniform = (typeof UNIFORMS)[number];
type Point = { x: number; y: number };

const toRgb = (hex: string) =>
  [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16) / 255);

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
    throw new Error(gl.getProgramInfoLog(program) ?? "Shader failed.");
  }
  return program;
}

/** Moves the spiral along and draws it, in one pass however many lines. */
export class Spiral {
  private gl: WebGL2RenderingContext;
  private uniforms: Record<Uniform, WebGLUniformLocation | null>;
  // Positions on the canvas from 0 to 1. The drawn one trails the real one.
  private target: Point = { x: 0.3, y: 0.3 };
  private pointer = this.target;
  private ripples: (Point & { age: number })[] = [];
  private wave = 0;
  private turn = 0;

  constructor(private canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: false });
    if (!gl) throw new Error("WebGL 2 is unavailable.");
    this.gl = gl;

    const program = createProgram(gl);
    gl.useProgram(program);
    this.uniforms = Object.fromEntries(
      UNIFORMS.map((name) => [name, gl.getUniformLocation(program, name)]),
    ) as typeof this.uniforms;
  }

  moveTo(x: number, y: number) {
    this.target = { x, y };
  }

  addRipple(x: number, y: number) {
    this.ripples = [...this.ripples, { x, y, age: 0 }].slice(-MAX_RIPPLES);
  }

  step(seconds: number, settings: Settings) {
    const { pointer, target } = this;
    const ease = 1 - Math.exp(-seconds * POINTER_EASE);
    this.pointer = {
      x: pointer.x + (target.x - pointer.x) * ease,
      y: pointer.y + (target.y - pointer.y) * ease,
    };

    // Everything runs faster toward the right of the screen.
    const elapsed = seconds * (1.2 + this.pointer.x * 3);
    this.wave -= elapsed;
    // A whole turn looks the same as none, so this never needs to grow.
    this.turn = (this.turn + elapsed * settings.spin * 0.25) % 1;

    this.ripples = this.ripples
      .map((ripple) => ({ ...ripple, age: ripple.age + seconds }))
      .filter(({ age }) => age < RIPPLE_SECONDS);
  }

  draw(settings: Settings) {
    const { shape, palette, rings, arms } = settings;
    const { gl, uniforms, canvas, pointer, ripples } = this;
    const { clientWidth, clientHeight } = canvas;
    const pixelRatio = Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO);
    const width = Math.round(clientWidth * pixelRatio);
    const height = Math.round(clientHeight * pixelRatio);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      gl.viewport(0, 0, width, height);
    }

    const colors = getColors(settings).map(toRgb);
    const reach = Math.hypot(clientWidth, clientHeight) / 2;

    gl.uniform2f(uniforms.size, clientWidth, clientHeight);
    gl.uniform1f(uniforms.pixelRatio, pixelRatio);
    gl.uniform2f(uniforms.pointer, pointer.x, pointer.y);
    gl.uniform1i(uniforms.shape, SHAPES.indexOf(shape));
    gl.uniform1f(uniforms.gap, Math.max(3, reach / rings));
    gl.uniform1f(uniforms.arms, arms);
    gl.uniform1f(uniforms.turn, this.turn);
    gl.uniform1f(uniforms.wave, this.wave);
    gl.uniform3fv(uniforms.colors, colors.flat());
    gl.uniform1i(uniforms.colorCount, colors.length);
    gl.uniform1f(uniforms.colorScale, palette === "Spectrum" ? 0 : 1 / 720);
    gl.uniform1f(uniforms.colorShift, this.wave / 60);
    if (ripples.length > 0) {
      // Measured from the center, upward, like the shader's own coordinates.
      const positions = ripples.flatMap(({ x, y, age }) => [
        (x - 0.5) * clientWidth,
        (0.5 - y) * clientHeight,
        age,
      ]);
      gl.uniform3fv(uniforms.ripples, positions);
    }
    gl.uniform1i(uniforms.rippleCount, ripples.length);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /** WebGL clears the canvas between frames, so draw right before reading. */
  capture(settings: Settings) {
    this.draw(settings);
    return this.canvas.toDataURL("image/png");
  }
}
