import { COLUMNS, GRID, ROWS, TILE, UNIVERSES, type Tile } from "./atlas";
import type { Size, View } from "./camera";
import { AGE_COLORS, toRgb } from "./colors";
import { createTexture, Program } from "./gl";
import { CELLS, SQUARES } from "./shaders";
import type { Multiverse } from "./multiverse";
import type { World } from "./world";

const MAX_PIXEL_RATIO = 2;
const BACKGROUND = toRgb("#07080c");
const NOWHERE = [-1, -1];

const STARTS = COLUMNS.starts.flatMap((x, index) => [x, ROWS.starts[index]]);
const COLORS = AGE_COLORS.flatMap(toRgb);

const toPair = (tile: Tile | null) =>
  tile ? [tile.column, tile.row] : NOWHERE;

type MapOptions = {
  ringed: Tile | null;
  /** An index into STATES, to dim every universe in another one. */
  highlighted: number | null;
  /** Stays bright while the others are dimmed. */
  spared: Tile | null;
  dimming: number;
};

/** Draws universes, all of them or only one. */
export class Painter {
  private program: Program;
  private worldCells: WebGLTexture;
  private size: Size = { width: 0, height: 0 };
  private pixelRatio = 1;

  constructor(private gl: WebGL2RenderingContext) {
    this.program = new Program(gl, SQUARES, CELLS);
    this.worldCells = createTexture(gl);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  /** Clears the stage, and fits it to its place on the page. */
  start(size: Size) {
    const { gl } = this;
    this.size = size;
    this.pixelRatio = Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO);
    const width = Math.round(size.width * this.pixelRatio);
    const height = Math.round(size.height * this.pixelRatio);
    if (gl.canvas.width !== width) gl.canvas.width = width;
    if (gl.canvas.height !== height) gl.canvas.height = height;

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, width, height);
    gl.clearColor(BACKGROUND[0], BACKGROUND[1], BACKGROUND[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }

  drawMap(
    { cells, states }: Multiverse,
    view: View,
    { ringed, highlighted, spared, dimming }: MapOptions,
  ) {
    this.draw(UNIVERSES, view, {
      cells,
      census: states,
      first: [0, 0],
      across: GRID,
      board: [TILE, TILE],
      ringed: toPair(ringed),
      highlighted: highlighted ?? -1,
      spared: toPair(spared),
      dimming,
      opacity: 1,
      showsFates: 0,
    });
  }

  /** One universe from the map, wherever the view puts it. */
  drawTile({ cells, states }: Multiverse, tile: Tile, view: View) {
    this.draw(1, view, {
      cells,
      census: states,
      first: toPair(tile),
      across: 1,
      board: [TILE, TILE],
      ringed: toPair(tile),
      highlighted: -1,
      spared: NOWHERE,
      dimming: 0,
      opacity: 1,
      showsFates: 0,
    });
  }

  drawWorld(
    world: World,
    { states }: Multiverse,
    view: View,
    options: { opacity: number; showsFates: boolean; ghosts: number[] },
  ) {
    const { gl } = this;
    const { columns, rows, ages, next } = world;
    const cells = new Uint8Array(ages.length * 2);
    for (let index = 0; index < ages.length; index++) {
      cells[index * 2] = ages[index];
      cells[index * 2 + 1] = next[index];
    }
    for (const index of options.ghosts) cells[index * 2 + 1] |= 2;
    gl.bindTexture(gl.TEXTURE_2D, this.worldCells);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RG8UI,
      columns,
      rows,
      0,
      gl.RG_INTEGER,
      gl.UNSIGNED_BYTE,
      cells,
    );

    this.draw(1, view, {
      cells: this.worldCells,
      census: states,
      first: [0, 0],
      across: 1,
      board: [columns, rows],
      ringed: NOWHERE,
      highlighted: -1,
      spared: NOWHERE,
      dimming: 0,
      opacity: options.opacity,
      showsFates: options.showsFates ? 1 : 0,
    });
  }

  private draw(
    count: number,
    { x, y, zoom }: View,
    values: Parameters<Program["use"]>[0],
  ) {
    const { gl, size } = this;
    this.program.use({
      ...values,
      stage: [size.width, size.height],
      view: [x, y, zoom],
      starts: STARTS,
      colors: COLORS,
      pixelsPerCell: zoom * this.pixelRatio,
    });
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
  }
}
