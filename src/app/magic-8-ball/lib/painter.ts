import { BALLS } from "./balls";
import { SIDES } from "./die";
import { EYE, FRAGMENT_SHADER, VERTEX_SHADER } from "./shader";
import { drawAnswers, drawNumbers } from "./textures";
import type { Mat3, Vec3 } from "./vectors";

const MAX_PIXEL_RATIO = 2;
/** Shares of the full resolution, for slower and slower devices. */
const RESOLUTIONS = [1, 0.7, 0.45, 0.3];
/** From the camera, which puts them a little in front of the big ball. */
const SPOT_DISTANCE = 6;

const UNIFORMS = [
  "center",
  "unit",
  "samples",
  "balls",
  "turns",
  "paints",
  "dieColor",
  "dye",
  "foam",
  "dieZ",
  "dieTurn",
  "normals",
  "ups",
  "numbers",
  "answers",
] as const;

export type Placed = { position: Vec3; radius: number };

export type Pose = {
  balls: (Placed & { turn: Mat3 })[];
  dieZ: number;
  dieTurn: Mat3;
  /** From 0 to 1, for how much the liquid was stirred up. */
  foam: number;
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
    throw new Error(gl.getProgramInfoLog(program) ?? "Shader failed.");
  }
  return program;
}

/** Follows light around the balls for every pixel of the canvas. */
export class Painter {
  /** Where the big ball hangs and its radius, in CSS pixels. */
  frame = { x: 0, y: 0, unit: 1 };
  /** Where each ball waits, in radiuses of the big one. */
  spots: Placed[] = [];

  private slowness = 0;
  private gl: WebGL2RenderingContext;
  private uniforms: Record<
    (typeof UNIFORMS)[number],
    WebGLUniformLocation | null
  >;

  constructor(
    private canvas: HTMLCanvasElement,
    /** Has a button for every ball, which starts with a square for it. */
    private rack: HTMLElement,
  ) {
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: false });
    if (!gl) throw new Error("WebGL 2 is unavailable.");
    this.gl = gl;

    const program = createProgram(gl);
    gl.useProgram(program);
    this.uniforms = Object.fromEntries(
      UNIFORMS.map((name) => [name, gl.getUniformLocation(program, name)]),
    ) as typeof this.uniforms;
    gl.uniform3fv(
      this.uniforms.normals,
      SIDES.flatMap(({ normal }) => normal),
    );
    gl.uniform3fv(
      this.uniforms.ups,
      SIDES.flatMap(({ up }) => up),
    );
    gl.uniform3fv(
      this.uniforms.paints,
      BALLS.flatMap(({ paint }) => paint),
    );
    gl.uniform1i(this.uniforms.numbers, 0);
    gl.uniform1i(this.uniforms.answers, 1);
    for (const unit of [gl.TEXTURE0, gl.TEXTURE1]) {
      gl.activeTexture(unit);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texParameteri(
        gl.TEXTURE_2D,
        gl.TEXTURE_MIN_FILTER,
        gl.LINEAR_MIPMAP_LINEAR,
      );
    }
  }

  private upload(unit: number, picture: OffscreenCanvas) {
    const { gl } = this;
    gl.activeTexture(unit);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, picture);
    gl.generateMipmap(gl.TEXTURE_2D);
  }

  setNumbers(fontFamily: string) {
    const numbers = BALLS.map(({ number }) => number);
    this.upload(this.gl.TEXTURE0, drawNumbers(numbers, fontFamily));
  }

  /** What's behind the window, which is only ever in sight on one ball. */
  setDie(index: number, fontFamily: string) {
    const { answers, die, dye } = BALLS[index];
    this.gl.uniform3fv(this.uniforms.dieColor, die);
    this.gl.uniform3fv(this.uniforms.dye, dye);
    this.upload(this.gl.TEXTURE1, drawAnswers(answers, fontFamily));
  }

  simplify() {
    this.slowness = Math.min(this.slowness + 1, RESOLUTIONS.length - 1);
  }

  /** Returns whether anything changed, which also clears the canvas. */
  resize() {
    const { gl, canvas, uniforms } = this;
    const { clientWidth, clientHeight } = canvas;
    const screenRatio = Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO);
    const ratio = screenRatio * RESOLUTIONS[this.slowness];
    const width = Math.round(clientWidth * ratio);
    const height = Math.round(clientHeight * ratio);
    if (canvas.width === width && canvas.height === height) return false;

    canvas.width = width;
    canvas.height = height;
    gl.viewport(0, 0, width, height);
    // Between the title and the other balls, with room to be raised.
    const top = clientHeight * 0.11;
    const space = this.rack.getBoundingClientRect().top - top;
    this.frame = {
      x: clientWidth / 2,
      y: top + space * 0.5,
      unit: Math.min(clientWidth * 0.31, space * 0.31),
    };
    this.spots = Array.from(this.rack.children, (button) =>
      this.findSpot(button.firstElementChild!.getBoundingClientRect()),
    );
    const { x, y, unit } = this.frame;
    gl.uniform2f(uniforms.center, x * ratio, height - y * ratio);
    gl.uniform1f(uniforms.unit, unit * ratio);
    // Sharp screens already have enough pixels for smooth edges.
    const needsSmoothing = screenRatio < 1.5 && this.slowness === 0;
    gl.uniform1i(uniforms.samples, needsSmoothing ? 2 : 1);
    return true;
  }

  /** The ball that fills this square on the page. */
  private findSpot({ left, top, width, height }: DOMRect): Placed {
    const [, eyeY, eyeZ] = EYE;
    const away = Math.hypot(eyeY, eyeZ);
    const scale = SPOT_DISTANCE / (this.frame.unit * away);
    const x = (left + width / 2 - this.frame.x) * scale;
    const y = (this.frame.y - top - height / 2) * scale;
    const ahead = 1 - SPOT_DISTANCE / away;
    return {
      position: [
        x,
        eyeY * ahead + (y * eyeZ) / away,
        eyeZ * ahead - (y * eyeY) / away,
      ],
      radius: (width / 2) * scale,
    };
  }

  draw({ balls, dieZ, dieTurn, foam }: Pose) {
    const { gl, uniforms } = this;
    gl.uniform4fv(
      uniforms.balls,
      balls.flatMap(({ position, radius }) => [...position, radius]),
    );
    gl.uniformMatrix3fv(
      uniforms.turns,
      true,
      balls.flatMap(({ turn }) => turn.flat()),
    );
    gl.uniform1f(uniforms.dieZ, dieZ);
    gl.uniformMatrix3fv(uniforms.dieTurn, true, dieTurn.flat());
    gl.uniform1f(uniforms.foam, foam);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
