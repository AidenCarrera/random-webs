import { GRID, ruleAt, TILE, UNIVERSES, type Tile } from "./atlas";
import { createFramebuffer, createTexture, Program } from "./gl";
import { SEED_SIZE } from "./patterns";
import { phaseRules } from "./rules";
import { CENSUS, COVER, STEP } from "./shaders";

const SIDE = GRID * TILE;

/** How a universe is doing, from its last two generations. */
export const STATES = ["Dead", "Frozen", "Flickering", "Boiling"] as const;

/** Changing more cells than this in one generation counts as boiling. */
const FEW_CHANGES = (TILE * TILE) / 32;

export type Census = {
  /** Live cells in each universe, row by row. */
  populations: Uint16Array;
  /** An index into STATES for each universe. */
  states: Uint8Array;
};

type Buffer = { texture: WebGLTexture; framebuffer: WebGLFramebuffer };

/** Every universe on the map, simulated on the GPU. */
export class Multiverse {
  generation = 0;
  private stepProgram: Program;
  private censusProgram: Program;
  private rules: WebGLTexture;
  private now: Buffer;
  private before: Buffer;
  private census: Buffer;

  constructor(private gl: WebGL2RenderingContext) {
    this.stepProgram = new Program(gl, COVER, STEP);
    this.censusProgram = new Program(gl, COVER, CENSUS);

    const phases = Array.from({ length: UNIVERSES }, (_, index) =>
      phaseRules(
        ruleAt({ column: index % GRID, row: Math.floor(index / GRID) }),
      ),
    );
    this.rules = createTexture(gl);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RG32UI,
      GRID,
      GRID,
      0,
      gl.RG_INTEGER,
      gl.UNSIGNED_INT,
      new Uint32Array(phases.flat()),
    );

    const createBuffer = (format: number, side: number): Buffer => {
      const texture = createTexture(gl);
      gl.texStorage2D(gl.TEXTURE_2D, 1, format, side, side);
      return { texture, framebuffer: createFramebuffer(gl, texture) };
    };
    this.now = createBuffer(gl.R8UI, SIDE);
    this.before = createBuffer(gl.R8UI, SIDE);
    this.census = createBuffer(gl.RGBA8, GRID);
  }

  get cells() {
    return this.now.texture;
  }

  /** The latest census, for shaders. */
  get states() {
    return this.census.texture;
  }

  /** Starts over with the same pattern in the middle of every universe. */
  seed(pattern: Uint8Array) {
    const margin = (TILE - SEED_SIZE) / 2;
    const cells = new Uint8Array(SIDE * SIDE);
    for (let y = 0; y < SIDE; y++) {
      const row = (y % TILE) - margin;
      if (row < 0 || row >= SEED_SIZE) continue;
      const line = pattern.subarray(row * SEED_SIZE, (row + 1) * SEED_SIZE);
      for (let x = margin; x < SIDE; x += TILE) cells.set(line, y * SIDE + x);
    }
    this.upload(this.now, cells);
    // Nothing came before, so everything counts as new.
    this.upload(this.before, new Uint8Array(SIDE * SIDE));
    this.generation = 0;
  }

  step() {
    this.run(this.stepProgram, this.before, SIDE, {
      cells: this.now.texture,
      rules: this.rules,
      phase: this.generation % 2,
    });
    [this.now, this.before] = [this.before, this.now];
    this.generation++;
  }

  takeCensus(): Census {
    const { gl } = this;
    this.run(this.censusProgram, this.census, GRID, {
      cells: this.now.texture,
      before: this.before.texture,
      fewChanges: FEW_CHANGES,
    });
    const pixels = new Uint8Array(UNIVERSES * 4);
    gl.readPixels(0, 0, GRID, GRID, gl.RGBA, gl.UNSIGNED_BYTE, pixels);

    const populations = new Uint16Array(UNIVERSES);
    const states = new Uint8Array(UNIVERSES);
    for (let index = 0; index < UNIVERSES; index++) {
      populations[index] = pixels[index * 4] + pixels[index * 4 + 1] * 256;
      states[index] = pixels[index * 4 + 2];
    }
    return { populations, states };
  }

  /** The age of every cell in one universe. */
  read({ column, row }: Tile) {
    const { gl } = this;
    const pixels = new Uint32Array(TILE * TILE * 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.now.framebuffer);
    gl.readPixels(
      column * TILE,
      row * TILE,
      TILE,
      TILE,
      gl.RGBA_INTEGER,
      gl.UNSIGNED_INT,
      pixels,
    );
    return Uint8Array.from(
      { length: TILE * TILE },
      (_, index) => pixels[index * 4],
    );
  }

  private upload({ texture }: Buffer, cells: Uint8Array) {
    const { gl } = this;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texSubImage2D(
      gl.TEXTURE_2D,
      0,
      0,
      0,
      SIDE,
      SIDE,
      gl.RED_INTEGER,
      gl.UNSIGNED_BYTE,
      cells,
    );
  }

  private run(
    program: Program,
    target: Buffer,
    side: number,
    values: Parameters<Program["use"]>[0],
  ) {
    const { gl } = this;
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.framebuffer);
    gl.viewport(0, 0, side, side);
    program.use(values);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
