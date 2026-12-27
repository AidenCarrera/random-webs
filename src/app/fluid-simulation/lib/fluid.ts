import {
  clearSurface,
  createPair,
  createSurface,
  deleteSurface,
  Program,
  swap,
  type Pair,
  type Surface,
} from "./gl";
import { PALETTES, toRgb } from "./palettes";
import type { Look, Settings } from "./settings";
import * as shaders from "./shaders";
import { Strokes, type Mark } from "./strokes";

// Cells along the short side of the screen.
const FLOW_CELLS = 160;
const INK_CELLS = 640;

const PRESSURE_ROUNDS = 28;
// How slowly plain rounds would settle, which sets how hard to speed them up.
const SPECTRAL_RADIUS = 0.998;

// No GPU has to support more than this, which very flat windows would need.
const MAX_CELLS = 2048;

const MAX_PIXEL_RATIO = 2;
const MAX_PIXELS = 4_000_000;
const PARTICLE_COLUMNS = 1024;
const MAX_PARTICLE_ROWS = 768;
const PARTICLES_PER_PIXEL = 0.3;
const PARTICLE_LIFETIME = 7;

type LookStyle = {
  /** How quickly the ink fades. */
  fade: number;
  brightness: number;
  gloss: number;
  /** Seconds of movement each particle draws, or none for a point. */
  tail: number;
};

const LOOK_STYLES: Record<Look, LookStyle> = {
  Dust: { fade: 0.55, brightness: 0.5, gloss: 0, tail: 0 },
  Silk: { fade: 0.55, brightness: 0.5, gloss: 0, tail: 0.05 },
  Ink: { fade: 0.08, brightness: 2.2, gloss: 1, tail: 0 },
};

const createPrograms = (gl: WebGL2RenderingContext) => ({
  advect: new Program(gl, shaders.ADVECT),
  stroke: new Program(gl, shaders.STROKE),
  curl: new Program(gl, shaders.CURL),
  whirl: new Program(gl, shaders.WHIRL),
  divergence: new Program(gl, shaders.DIVERGENCE),
  pressure: new Program(gl, shaders.PRESSURE),
  release: new Program(gl, shaders.RELEASE),
  moveParticles: new Program(gl, shaders.MOVE_PARTICLES),
  drawParticles: new Program(
    gl,
    shaders.PARTICLE_FRAGMENT,
    shaders.PARTICLE_VERTEX,
  ),
  ink: new Program(gl, shaders.INK),
  finish: new Program(gl, shaders.FINISH),
});

/** Matches the canvas to its place on the page. True when it changed. */
function resizeCanvas(canvas: HTMLCanvasElement) {
  const clientWidth = Math.max(1, canvas.clientWidth);
  const clientHeight = Math.max(1, canvas.clientHeight);
  const pixelRatio = Math.min(
    window.devicePixelRatio,
    MAX_PIXEL_RATIO,
    Math.sqrt(MAX_PIXELS / (clientWidth * clientHeight)),
  );
  const width = Math.round(clientWidth * pixelRatio);
  const height = Math.round(clientHeight * pixelRatio);
  if (canvas.width === width && canvas.height === height) return false;
  canvas.width = width;
  canvas.height = height;
  return true;
}

function createSurfaces(gl: WebGL2RenderingContext) {
  const { width, height } = gl.canvas;
  const fit = (cells: number) => {
    const scale = Math.min(
      cells / Math.min(width, height),
      MAX_CELLS / Math.max(width, height),
    );
    return {
      width: Math.round(width * scale),
      height: Math.round(height * scale),
    };
  };
  const flow = fit(FLOW_CELLS);
  const single = { ...flow, format: gl.R16F };

  return {
    velocity: createPair(gl, { ...flow, format: gl.RG16F }),
    ink: createPair(gl, { ...fit(INK_CELLS), format: gl.RGBA16F }),
    curl: createSurface(gl, single),
    divergence: createSurface(gl, single),
    pressure: [0, 1, 2].map(() => createSurface(gl, single)),
    scene: createSurface(gl, {
      width,
      height,
      format: gl.RGBA16F,
      hasMipmaps: true,
    }),
  };
}

type Surfaces = ReturnType<typeof createSurfaces>;

/** A fluid with ink in it, and particles that ride along. */
export class Fluid {
  readonly strokes = new Strokes();
  private gl: WebGL2RenderingContext;
  private programs: ReturnType<typeof createPrograms>;
  private surfaces: Surfaces;
  private particles?: Pair;
  private frame = 0;

  constructor(private canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl2", {
      alpha: false,
      antialias: false,
      powerPreference: "high-performance",
    });
    if (!gl) throw new Error("WebGL 2 is unavailable.");
    if (!gl.getExtension("EXT_color_buffer_float")) {
      throw new Error("This GPU can't draw into float textures.");
    }
    this.gl = gl;
    this.programs = createPrograms(gl);
    resizeCanvas(canvas);
    this.surfaces = createSurfaces(gl);
  }

  private get aspect() {
    return this.canvas.width / this.canvas.height;
  }

  step(seconds: number, settings: Settings, isFrozen: boolean) {
    if (resizeCanvas(this.canvas)) this.resizeSurfaces();
    this.fitParticles(settings);
    const marks = this.strokes.advance(
      seconds,
      settings,
      this.aspect,
      isFrozen,
    );

    // A frozen fluid still takes strokes, and lets them loose once it thaws.
    if (!isFrozen) this.carry(seconds, settings);
    this.paint(marks);
    if (isFrozen) return;
    this.whirl(seconds, settings);
    this.settle(marks);
    this.moveParticles(seconds);
  }

  draw({ palette, look }: Settings) {
    const { gl, programs, aspect } = this;
    const { ink, scene } = this.surfaces;
    const { brightness, gloss, tail } = LOOK_STYLES[look];
    const colors = PALETTES[palette].map(toRgb);

    programs.ink.fill(scene, {
      ink: ink.read,
      base: colors[1].map((channel) => channel * 0.03),
      brightness,
      gloss,
    });
    if (this.particles && look !== "Ink") {
      const { read } = this.particles;
      const count = read.width * read.height;
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      programs.drawParticles.draw(
        scene,
        {
          particles: read,
          ink: ink.read,
          colors: colors.flat(),
          aspect,
          tail,
          size: (this.canvas.width / this.canvas.clientWidth) * 1.5,
        },
        tail > 0 ? gl.LINES : gl.POINTS,
        tail > 0 ? count * 2 : count,
      );
      gl.disable(gl.BLEND);
    }

    // The smaller copies of the scene are what its glow is made of.
    gl.bindTexture(gl.TEXTURE_2D, scene.texture);
    gl.generateMipmap(gl.TEXTURE_2D);
    programs.finish.fill(null, { scene });
  }

  reset() {
    const { velocity, ink } = this.surfaces;
    clearSurface(this.gl, velocity.read);
    clearSurface(this.gl, ink.read);
    this.scatterParticles();
    this.strokes.reset();
  }

  /** WebGL clears the canvas between frames, so draw right before reading. */
  capture(settings: Settings) {
    this.draw(settings);
    return this.canvas.toDataURL("image/png");
  }

  /** The page can outlive the canvas by a long time, memory and all. */
  dispose() {
    this.deleteSurfaces(this.surfaces);
    this.deleteParticles();
  }

  private deleteSurfaces(surfaces: Surfaces) {
    const { velocity, ink, pressure, curl, divergence, scene } = surfaces;
    for (const surface of [
      ...Object.values(velocity),
      ...Object.values(ink),
      ...pressure,
      curl,
      divergence,
      scene,
    ]) {
      deleteSurface(this.gl, surface);
    }
  }

  private deleteParticles() {
    if (!this.particles) return;
    deleteSurface(this.gl, this.particles.read);
    deleteSurface(this.gl, this.particles.write);
    this.particles = undefined;
  }

  private resizeSurfaces() {
    const old = this.surfaces;
    this.surfaces = createSurfaces(this.gl);
    this.stretch(old.velocity.read, this.surfaces.velocity.read);
    this.stretch(old.ink.read, this.surfaces.ink.read);
    this.deleteSurfaces(old);
  }

  private stretch(from: Surface, to: Surface) {
    const still = { velocity: from, seconds: 0, aspect: 1, keep: 1 };
    this.programs.advect.fill(to, { ...still, source: from });
  }

  /** Small screens get fewer particles, so they look just as dense. */
  private fitParticles({ particles: percentage }: Settings) {
    const { gl, canvas } = this;
    const area = canvas.clientWidth * canvas.clientHeight;
    const count = area * PARTICLES_PER_PIXEL * (percentage / 100);
    const rows = Math.ceil(count / PARTICLE_COLUMNS);
    const height = Math.min(MAX_PARTICLE_ROWS, Math.max(1, rows));
    if (this.particles?.read.height === height) return;

    this.deleteParticles();
    this.particles = createPair(gl, {
      width: PARTICLE_COLUMNS,
      height,
      format: gl.RGBA32F,
      isSmooth: false,
    });
    this.scatterParticles();
  }

  /** Moves the velocity and the ink along with the flow. */
  private carry(seconds: number, { look }: Settings) {
    const { velocity, ink } = this.surfaces;
    const { advect } = this.programs;
    const flow = { velocity: velocity.read, seconds, aspect: this.aspect };

    advect.fill(ink.write, {
      ...flow,
      source: ink.read,
      keep: Math.exp(-seconds * LOOK_STYLES[look].fade),
    });
    swap(ink);
    advect.fill(velocity.write, {
      ...flow,
      source: velocity.read,
      keep: Math.exp(-seconds * 0.25),
    });
    swap(velocity);
  }

  private paint(marks: Mark[]) {
    const { gl, aspect } = this;
    const { velocity, ink } = this.surfaces;
    const { stroke } = this.programs;

    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(
      gl.SRC_ALPHA,
      gl.ONE_MINUS_SRC_ALPHA,
      gl.ONE,
      gl.ONE_MINUS_SRC_ALPHA,
    );
    for (const { from, to, radius, push, spin, grip, color } of marks) {
      stroke.fill(velocity.read, {
        from,
        to,
        aspect,
        radius: spin === 0 ? radius : radius * 1.8,
        value: push,
        spin,
        strength: grip,
      });
      stroke.fill(ink.read, {
        from,
        to,
        aspect,
        radius: radius * 0.7,
        value: color,
        spin: 0,
        strength: 0.35,
      });
    }
    gl.disable(gl.BLEND);
  }

  private whirl(seconds: number, { swirl }: Settings) {
    const { velocity, curl } = this.surfaces;
    this.programs.curl.fill(curl, { velocity: velocity.read });
    this.programs.whirl.fill(velocity.write, {
      velocity: velocity.read,
      curl,
      amount: seconds * swirl * 0.1,
    });
    swap(velocity);
  }

  /** Makes room for whatever flows in, so the fluid can't pile up. */
  private settle(marks: Mark[]) {
    const { gl, programs } = this;
    const { velocity, divergence, pressure } = this.surfaces;
    programs.divergence.fill(divergence, { velocity: velocity.read });
    this.pull(marks);

    // Chebyshev acceleration: each round overshoots a little more, which
    // settles large areas in far fewer rounds. It has to start from nothing,
    // because last frame's pressure would make the fluid boil.
    let [next, latest, older] = pressure;
    clearSurface(gl, latest);
    clearSurface(gl, older);
    let momentum = 1;
    for (let round = 0; round < PRESSURE_ROUNDS; round++) {
      programs.pressure.fill(next, {
        pressure: latest,
        older,
        divergence,
        momentum,
      });
      [next, latest, older] = [older, next, latest];
      const share = round === 0 ? 2 : 4;
      momentum = 1 / (1 - (SPECTRAL_RADIUS ** 2 * momentum) / share);
    }

    programs.release.fill(velocity.write, {
      pressure: latest,
      velocity: velocity.read,
    });
    swap(velocity);
  }

  /** Opens drains and springs, which the pressure then feeds. */
  private pull(marks: Mark[]) {
    const { gl, aspect } = this;
    const { divergence } = this.surfaces;
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    for (const { from, to, radius, pull } of marks) {
      if (pull === 0) continue;
      const flow = (2 * pull) / radius / divergence.height;
      const drain = { from, to, aspect, radius, spin: 0, strength: 1 };
      const { stroke } = this.programs;
      stroke.fill(divergence, { ...drain, value: [flow, 0, 0] });
      if (pull < 0) continue;
      // A plug in the middle keeps the particles circling around the drain.
      stroke.fill(divergence, {
        ...drain,
        radius: radius * 0.75,
        value: [-flow, 0, 0],
      });
    }
    gl.disable(gl.BLEND);
  }

  private moveParticles(seconds: number, turnover?: number) {
    if (!this.particles) return;
    this.programs.moveParticles.fill(this.particles.write, {
      particles: this.particles.read,
      velocity: this.surfaces.velocity.read,
      seconds,
      aspect: this.aspect,
      frame: this.frame++,
      turnover: turnover ?? seconds / PARTICLE_LIFETIME,
    });
    swap(this.particles);
  }

  private scatterParticles() {
    this.moveParticles(0, 1);
  }
}
