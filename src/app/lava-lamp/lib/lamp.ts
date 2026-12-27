import { toLinear, type Colors } from "./colors";
import {
  EYE_LEVEL,
  FRAGMENT,
  PERSPECTIVE,
  PROFILE_SIZE,
  REFRACTION,
  VERTEX,
} from "./shader";
import {
  getGlassSpan,
  getHeight,
  getRadius,
  SHAPES,
  type LampShape,
} from "./shapes";
import { Wax, type Ray, type Spot } from "./wax";

const MAX_PIXEL_RATIO = 2;
const MAX_PIXELS = 3_500_000;
const MIN_QUALITY = 0.35;
const MAX_TILT = 0.5;
const TILT_STIFFNESS = 60;
const TILT_DAMPING = 2.6;
const LIGHT_SPEED = 2.2;

export type LampState = {
  shape: LampShape;
  colors: Colors;
  /** 0 to 1. */
  heat: number;
  isOn: boolean;
};

export type LampPart = "wax" | "body" | "base" | null;

function createProgram(gl: WebGL2RenderingContext) {
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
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

const approach = (from: number, to: number, amount: number) =>
  from + (to - from) * (1 - Math.exp(-amount));

/** The lamp on its table. Spots are in lamp heights from its foot. */
export class Lamp {
  readonly wax = new Wax();
  private gl: WebGL2RenderingContext;
  private uniforms: Record<string, WebGLUniformLocation | null> = {};
  private origin = { x: 0, y: 0 };
  private scale = 1;
  private pixelRatio = 1;
  private quality = 1;
  private shape: LampShape = SHAPES[0];
  private shownColors?: Colors;
  private wax3: number[] = [0, 0, 0];
  private liquid3: number[] = [0, 0, 0];
  private power = 0;
  private tilt = 0;
  private tiltSpeed = 0;
  private heldTilt: number | null = null;
  private pull: Spot | null = null;

  constructor(private canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: false });
    if (!gl) throw new Error("WebGL 2 is unavailable.");
    this.gl = gl;
    const program = createProgram(gl);
    gl.useProgram(program);
    const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) as number;
    for (let index = 0; index < count; index++) {
      const { name } = gl.getActiveUniform(program, index)!;
      this.uniforms[name.replace("[0]", "")] = gl.getUniformLocation(
        program,
        name,
      );
    }
  }

  /** For devices that can't keep up. Takes effect with the next resize. */
  lowerQuality() {
    this.quality = Math.max(MIN_QUALITY, this.quality * 0.75);
  }

  /** Stands the lamp in the middle of the free space. */
  resize(space: DOMRect) {
    const { canvas, gl } = this;
    const { clientWidth, clientHeight } = canvas;
    this.pixelRatio =
      this.quality *
      Math.min(
        window.devicePixelRatio,
        MAX_PIXEL_RATIO,
        Math.sqrt(MAX_PIXELS / (clientWidth * clientHeight)),
      );
    canvas.width = Math.round(clientWidth * this.pixelRatio);
    canvas.height = Math.round(clientHeight * this.pixelRatio);
    gl.viewport(0, 0, canvas.width, canvas.height);
    this.scale = Math.min(space.height, space.width * 1.75);
    this.origin = {
      x: space.left + space.width / 2,
      y: space.bottom - (space.height - this.scale) * 0.3,
    };
  }

  update(seconds: number, state: LampState) {
    const { shape, colors, heat, isOn } = state;
    this.shape = shape;
    this.power = approach(this.power, isOn ? 1 : 0, seconds * LIGHT_SPEED);

    const isNew = this.shownColors === undefined;
    const blend = isNew ? 100 : seconds * 5;
    this.shownColors = colors;
    const [wax, liquid] = [toLinear(colors.wax), toLinear(colors.liquid)];
    this.wax3 = this.wax3.map((c, i) => approach(c, wax[i], blend));
    this.liquid3 = this.liquid3.map((c, i) => approach(c, liquid[i], blend));

    if (this.heldTilt === null) {
      this.tiltSpeed -= this.tilt * TILT_STIFFNESS * seconds;
      this.tiltSpeed *= Math.exp(-TILT_DAMPING * seconds);
      this.tilt += this.tiltSpeed * seconds;
    } else {
      const next = approach(this.tilt, this.heldTilt, seconds * 14);
      this.tiltSpeed = seconds > 0 ? (next - this.tilt) / seconds : 0;
      this.tilt = next;
    }
    // Wax lags behind when the lamp is moved.
    for (const blob of this.wax.blobs) {
      blob.vx += this.tiltSpeed * blob.y * 0.35 * seconds;
    }
    this.wax.step(seconds, {
      shape,
      heat: isOn ? 0.55 + heat * 0.75 : 0,
      tilt: this.tilt,
      pull: this.pull,
    });
  }

  draw() {
    const { gl, uniforms, shape, scale, pixelRatio, origin } = this;
    const height = getHeight(shape);
    const { bottom, top } = getGlassSpan(shape);
    gl.uniform2f(
      uniforms.origin,
      origin.x * pixelRatio,
      this.canvas.height - origin.y * pixelRatio,
    );
    gl.uniform1f(uniforms.scale, scale * pixelRatio);
    gl.uniform2f(uniforms.pivot, this.pivot, 0);
    gl.uniform1f(uniforms.tilt, this.tilt);
    gl.uniform1fv(
      uniforms.profile,
      Array.from({ length: PROFILE_SIZE }, (_, index) =>
        getRadius(shape, (index / (PROFILE_SIZE - 1)) * height),
      ),
    );
    gl.uniform2f(uniforms.glass, bottom, top);
    gl.uniform1f(uniforms.height, height);
    gl.uniform4fv(
      uniforms.blobs,
      this.wax.blobs.flatMap(({ x, y, z, radius }) => [x, y, z, radius]),
    );
    gl.uniform3fv(uniforms.wax, this.wax3);
    gl.uniform3fv(uniforms.liquid, this.liquid3);
    gl.uniform1f(uniforms.power, this.power);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /** What is at a point on the page. */
  findPart(x: number, y: number): LampPart {
    const spot = this.toSpot(x, y);
    const { bottom, top } = getGlassSpan(this.shape);
    const isInside =
      spot.y > -0.02 &&
      spot.y < getHeight(this.shape) + 0.02 &&
      Math.abs(spot.x) < getRadius(this.shape, Math.max(0, spot.y)) + 0.015;
    if (!isInside) return null;
    if (spot.y < bottom) return "base";
    return spot.y < top && this.wax.isNear(this.lookInto(spot))
      ? "wax"
      : "body";
  }

  pullWax(x: number, y: number) {
    const ray = this.lookInto(this.toSpot(x, y));
    // Where the line passes the middle of the lamp.
    this.pull = { x: ray.x - (ray.dx * ray.z) / ray.dz, y: ray.y };
  }

  /** Leans the lamp by how far its grabbed point has moved. */
  lean(distance: number, grabbedY: number) {
    const lever = Math.max(0.35, (this.origin.y - grabbedY) / this.scale);
    const tilt = Math.atan(distance / this.scale / lever);
    this.heldTilt = Math.min(MAX_TILT, Math.max(-MAX_TILT, tilt));
  }

  release() {
    this.heldTilt = null;
    this.pull = null;
  }

  /** The edge of the foot that the lamp leans on. */
  private get pivot() {
    return getRadius(this.shape, 0) * Math.tanh(this.tilt * 30);
  }

  /** Bends a line of sight the way the shader does. */
  private lookInto({ x, y }: Spot): Ray {
    let level = y;
    let radius = 0;
    let z = 0;
    for (let round = 0; round < 4; round++) {
      radius = getRadius(this.shape, Math.max(0, level));
      z = Math.sqrt(Math.max(0, radius ** 2 - x ** 2));
      level = EYE_LEVEL + (y - EYE_LEVEL) * (1 - z * PERSPECTIVE);
    }
    const facing = z / radius;
    const bend =
      facing / REFRACTION - Math.sqrt(1 - (1 - facing ** 2) / REFRACTION ** 2);
    return {
      x,
      y: level,
      z,
      dx: (bend * x) / radius,
      dz: bend * facing - 1 / REFRACTION,
    };
  }

  private toSpot(x: number, y: number): Spot {
    const { origin, scale, pivot, tilt } = this;
    const dx = (x - origin.x) / scale - pivot;
    const dy = (origin.y - y) / scale;
    return {
      x: dx * Math.cos(tilt) - dy * Math.sin(tilt) + pivot,
      y: dx * Math.sin(tilt) + dy * Math.cos(tilt),
    };
  }
}
