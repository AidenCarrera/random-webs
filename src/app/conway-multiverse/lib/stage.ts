import {
  COLUMNS,
  getCenter,
  locate,
  ROWS,
  TILE,
  tileAt,
  type Tile,
} from "./atlas";
import {
  blend,
  Camera,
  ease,
  type Point,
  type Size,
  type View,
} from "./camera";
import { Painter } from "./painter";
import { SEED_SIZE } from "./patterns";
import type { Rule } from "./rules";
import { Multiverse, type Census } from "./multiverse";
import { World } from "./world";

const TRAVEL_SECONDS = 0.45;
const REPORT_SECONDS = 0.12;

/** The magnified universe next to the pointer, in pixels. */
export const LENS_SIZE = 160;
/** From this size on, universes are clear enough without it. */
export const CLEAR_TILE = 64;
const LENS_GAP = 22;
/** Room for the text under the lens. */
const LENS_TEXT = 60;

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

export type StageState = {
  /** What every universe starts with. */
  seed: Uint8Array;
  /** The universe that is open. */
  rule: Rule | null;
  isPlaying: boolean;
  /** Generations per second. */
  rate: number;
  /** An index into STATES, to dim every universe in another one. */
  highlighted: number | null;
  /** A universe that is ringed on the map. */
  pointedOut: Rule | null;
  showsFates: boolean;
  isCalm: boolean;
};

export type Report = {
  generation: number;
  /** Live cells in the open universe, if there is one. */
  population: number | null;
  census: Census;
};

/** Everything on the canvas: the map, or the universe that is open. */
export class Stage {
  readonly camera = new Camera();
  world: World | null = null;
  /** Holds time still while the visitor draws. */
  isHeld = false;
  private multiverse: Multiverse;
  private painter: Painter;
  private size: Size = { width: 0, height: 0 };
  private seed?: Uint8Array;
  private rule: Rule | null = null;
  /** Where the open universe is on the map. */
  private tile: Tile | null = null;
  private pointer: Point | null = null;
  /** From 0 on the map, past 1 up close, to 2 in the open universe. */
  private depth = 0;
  private owed = 0;
  /** Cells that are about to be filled. */
  private ghosts: number[] = [];
  private lastState?: StageState;
  /** Whether the canvas and the numbers next to it are out of date. */
  private needsDrawing = true;
  private needsReport = true;
  private sinceReport = 0;

  constructor(
    private canvas: HTMLCanvasElement,
    private onReport: (report: Report) => void,
  ) {
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: false });
    if (!gl) throw new Error("WebGL 2 is unavailable.");
    this.multiverse = new Multiverse(gl);
    this.painter = new Painter(gl);
  }

  update(seconds: number, state: StageState) {
    this.resize();
    if (state.seed !== this.seed) {
      this.seed = state.seed;
      this.multiverse.seed(state.seed);
      this.refresh();
    }
    if (state.rule !== this.rule) this.follow(state.rule);

    const travel = state.isCalm ? 2 : seconds / TRAVEL_SECONDS;
    const target = state.rule === null ? 0 : 2;
    const { depth } = this;
    const { view } = this.camera;
    this.depth += clamp(target - depth, -travel, travel);
    if (!this.world && this.depth >= 1 && state.rule !== null) {
      this.world = this.createWorld(state.rule);
      this.refresh();
    } else if (this.world && this.depth <= 1 && state.rule === null) {
      this.world = null;
      this.refresh();
    }

    this.camera.update(seconds);
    this.live(seconds, state);
    const hasMoved = view !== this.camera.view || depth !== this.depth;
    if (this.needsDrawing || hasMoved || state !== this.lastState) {
      this.draw(state);
    }
    this.lastState = state;
    this.sinceReport += seconds;
    if (this.needsReport && this.sinceReport > REPORT_SECONDS) this.report();
  }

  private refresh() {
    this.needsDrawing = true;
    this.needsReport = true;
  }

  step() {
    if (this.world) this.world.step();
    else this.multiverse.step();
    this.refresh();
  }

  /** Changes the open universe by hand. */
  edit(change: (world: World) => void) {
    if (!this.world) return;
    change(this.world);
    this.owed = 0;
    this.refresh();
  }

  /** Shows which cells would be filled. */
  preview(cells: number[]) {
    this.ghosts = cells;
    this.needsDrawing = true;
  }

  /** Points at a spot, in pixels from the middle. */
  point(pointer: Point | null) {
    this.pointer = pointer;
    this.needsDrawing = true;
  }

  /** Whether the whole map is there, and not on its way to a universe. */
  get isOnMap() {
    return this.depth === 0;
  }

  /** The universe under the pointer. */
  get hovered() {
    if (!this.pointer || !this.isOnMap) return null;
    const { x, y, zoom } = this.camera.view;
    return tileAt(x + this.pointer.x / zoom, y + this.pointer.y / zoom);
  }

  /** The first and last column and row in view, or null from too far away. */
  get visibleRange() {
    const { x, y, zoom } = this.camera.view;
    if (zoom * TILE < CLEAR_TILE) return null;
    const find = (starts: number[], middle: number, side: number) => {
      const reach = side / 2 / zoom;
      const first = starts.findIndex((start) => start + TILE > middle - reach);
      const last = starts.findLastIndex((start) => start < middle + reach);
      return [first, last];
    };
    return [
      ...find(COLUMNS.starts, x, this.size.width),
      ...find(ROWS.starts, y, this.size.height),
    ];
  }

  /** The cell of the open universe at a spot, or -1. */
  getCell({ x, y }: Point) {
    if (!this.world) return -1;
    const { columns, rows } = this.world;
    const { view } = this.getBoard();
    const column = Math.floor(view.x + x / view.zoom);
    const row = Math.floor(view.y + y / view.zoom);
    if (column < 0 || row < 0 || column >= columns || row >= rows) return -1;
    return row * columns + column;
  }

  /** The top left corner of the lens, or null when there's nothing to see. */
  get lens(): Point | null {
    if (!this.pointer || !this.hovered) return null;
    if (this.camera.view.zoom * TILE >= CLEAR_TILE) return null;
    const { width, height } = this.size;
    // On the other side of the pointer when it would be cut off.
    const place = (at: number, length: number, side: number) =>
      at + LENS_GAP + length > side / 2
        ? at - LENS_GAP - length
        : at + LENS_GAP;
    return {
      x: place(this.pointer.x, LENS_SIZE, width),
      y: place(this.pointer.y, LENS_SIZE + LENS_TEXT, height),
    };
  }

  private resize() {
    const { clientWidth: width, clientHeight: height } = this.canvas;
    if (width === this.size.width && height === this.size.height) return;
    this.size = { width, height };
    this.camera.resize(this.size);
    const { columns, rows } = this.getBoard();
    this.world &&= this.world.resize(columns, rows);
    this.refresh();
  }

  private follow(rule: Rule | null) {
    if (rule === null) {
      this.ghosts = [];
      if (this.tile) this.camera.bringIntoView(getCenter(this.tile), TILE);
    } else {
      this.tile = locate(rule);
      this.world?.setRule(rule);
      // Nowhere on the map to fly to.
      if (!this.tile) this.depth = 2;
    }
    this.rule = rule;
    this.refresh();
  }

  /** The board fills the stage, and its middle lines up with the pixels. */
  private getBoard() {
    const cell = window.matchMedia("(pointer: coarse)").matches ? 12 : 10;
    const { width, height } = this.size;
    const columns = Math.max(TILE, Math.floor(width / cell));
    const rows = Math.max(16, Math.floor(height / cell));
    const align = (side: number, cells: number) =>
      (side / 2 - Math.floor((side - cells * cell) / 2)) / cell;
    const view: View = {
      x: align(width, columns),
      y: align(height, rows),
      zoom: cell,
    };
    return { columns, rows, view };
  }

  /** Continues with the cells of the universe on the map, if it's there. */
  private createWorld(rule: Rule) {
    const { columns, rows } = this.getBoard();
    if (!this.tile) {
      const world = new World(columns, rows, rule);
      world.scatter();
      return world;
    }
    const { generation } = this.multiverse;
    const ages = this.multiverse.read(this.tile);
    // The dead get to show how it happened.
    if (this.seed && ages.every((age) => age === 0)) {
      const world = new World(columns, rows, rule);
      world.load(this.seed, SEED_SIZE);
      return world;
    }
    const world = new World(columns, rows, rule, generation % 2);
    world.load(ages, TILE);
    world.generation = generation;
    return world;
  }

  /** The view of the map in which a universe lines up with its open board. */
  private getTileView({ column, row }: Tile): View {
    const { columns, rows, view } = this.getBoard();
    return {
      x: COLUMNS.starts[column] + view.x - Math.floor((columns - TILE) / 2),
      y: ROWS.starts[row] + view.y - Math.floor((rows - TILE) / 2),
      zoom: view.zoom,
    };
  }

  private live(seconds: number, { isPlaying, rate }: StageState) {
    if (this.isHeld) this.owed = 0;
    const isWaiting = this.world && !this.world.canChange;
    if (!isPlaying || this.isHeld || isWaiting) return;
    // One generation per frame at most, so a slow device just runs slower.
    this.owed = Math.min(1, this.owed + seconds * rate);
    if (this.owed < 1) return;
    this.owed -= 1;
    this.step();
  }

  private draw({ highlighted, pointedOut, showsFates }: StageState) {
    const { painter, multiverse, camera, tile, world, depth, lens } = this;
    const closeness = ease(Math.min(1, depth));
    this.needsDrawing = false;
    painter.start(this.size);

    if (depth < 2) {
      const view = tile
        ? blend(camera.view, this.getTileView(tile), closeness)
        : camera.view;
      const target = pointedOut === null ? null : locate(pointedOut);
      painter.drawMap(multiverse, view, {
        ringed: this.hovered ?? target,
        highlighted: this.isOnMap ? highlighted : null,
        spared: tile,
        dimming: closeness,
      });
    }
    if (world) {
      painter.drawWorld(world, multiverse, this.getBoard().view, {
        opacity: depth - 1,
        showsFates,
        ghosts: this.ghosts,
      });
    }
    if (lens && this.hovered) {
      const { column, row } = this.hovered;
      const zoom = LENS_SIZE / TILE;
      painter.drawTile(multiverse, this.hovered, {
        x: COLUMNS.starts[column] - lens.x / zoom,
        y: ROWS.starts[row] - lens.y / zoom,
        zoom,
      });
    }
  }

  private report() {
    this.needsReport = false;
    this.sinceReport = 0;
    this.onReport({
      generation: (this.world ?? this.multiverse).generation,
      population: this.world?.population ?? null,
      census: this.multiverse.takeCensus(),
    });
  }
}
