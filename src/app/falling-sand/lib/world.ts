import type { DiscoveryId } from "./discoveries";
import { Material, MATERIALS } from "./materials";

export const randomInt = (max: number) => Math.floor(Math.random() * max);

export type Grid = {
  width: number;
  height: number;
  cells: Uint8Array;
  /** Whatever a material needs to remember, mostly how long it has left. */
  life: Uint16Array;
  shade: Uint8Array;
};

/** A lightning bolt that is still visible, as a list of cells. */
export type Bolt = { cells: number[]; framesLeft: number };

/** The grid, and the small steps that every rule is made of. */
export class World implements Grid {
  width: number;
  height: number;
  cells: Uint8Array;
  life: Uint16Array;
  shade: Uint8Array;
  frame = 1;
  bolts: Bolt[] = [];
  onDiscover?: (id: DiscoveryId) => void;
  /** The frame each cell last had its turn. */
  private turns: Uint32Array;
  /** The world as it was when there was more room for it. */
  private whole: Grid | null = null;
  /** Where and when something last blew up. */
  lastBlast = { index: 0, frame: -Infinity };

  constructor(width: number, height: number) {
    const size = width * height;
    this.width = width;
    this.height = height;
    this.cells = new Uint8Array(size);
    this.life = new Uint16Array(size);
    this.shade = new Uint8Array(size);
    this.turns = new Uint32Array(size);
  }

  isInside(x: number, y: number) {
    return x >= 0 && x < this.width && y >= 0 && y < this.height;
  }

  /** What is at a spot, with nothing at all outside. */
  at(x: number, y: number) {
    return (
      this.isInside(x, y) ? this.cells[y * this.width + x] : Material.EMPTY
    ) as Material;
  }

  hasHadTurn(index: number) {
    return this.turns[index] === this.frame;
  }

  endTurn(index: number) {
    this.turns[index] = this.frame;
  }

  /** Turns a cell into something else, which has to wait for the next frame. */
  set(index: number, material: Material, life = 0) {
    this.cells[index] = material;
    this.life[index] = life;
    this.shade[index] = randomInt(MATERIALS[material].colors.length);
    this.turns[index] = this.frame;
  }

  swap(a: number, b: number) {
    for (const layer of [this.cells, this.life, this.shade]) {
      const value = layer[a];
      layer[a] = layer[b];
      layer[b] = value;
    }
    this.endTurn(a);
    this.endTurn(b);
  }

  /** Moves a cell, and whatever it lands on is gone. */
  move(from: number, to: number) {
    this.cells[to] = this.cells[from];
    this.life[to] = this.life[from];
    this.shade[to] = this.shade[from];
    this.endTurn(to);
    this.cells[from] = Material.EMPTY;
    this.life[from] = 0;
    this.shade[from] = 0;
  }

  /** A neighbor that is in a table, or -1. Diagonals count. */
  findIn(x: number, y: number, table: Uint8Array) {
    const { width, height, cells } = this;
    const top = y > 0 ? y - 1 : 0;
    const bottom = y < height - 1 ? y + 1 : y;
    const left = x > 0 ? x - 1 : 0;
    const right = x < width - 1 ? x + 1 : x;
    for (let row = top; row <= bottom; row++) {
      for (let column = left; column <= right; column++) {
        if (row === y && column === x) continue;
        const index = row * width + column;
        if (table[cells[index]]) return index;
      }
    }
    return -1;
  }

  /** A neighbor of one material, or -1. */
  find(x: number, y: number, material: Material) {
    return this.findIn(x, y, ONLY[material]);
  }

  forEachNeighbor(x: number, y: number, visit: (index: number) => void) {
    for (let row = y - 1; row <= y + 1; row++) {
      for (let column = x - 1; column <= x + 1; column++) {
        const isSelf = row === y && column === x;
        if (isSelf || !this.isInside(column, row)) continue;
        visit(row * this.width + column);
      }
    }
  }

  forEachWithin(
    centerX: number,
    centerY: number,
    radius: number,
    visit: (index: number, x: number, y: number) => void,
  ) {
    const top = Math.max(0, centerY - radius);
    const bottom = Math.min(this.height - 1, centerY + radius);
    const left = Math.max(0, centerX - radius);
    const right = Math.min(this.width - 1, centerX + radius);
    for (let y = top; y <= bottom; y++) {
      for (let x = left; x <= right; x++) {
        const isWithin = (x - centerX) ** 2 + (y - centerY) ** 2 <= radius ** 2;
        if (isWithin) visit(y * this.width + x, x, y);
      }
    }
  }

  clear() {
    this.whole = null;
    this.cells.fill(Material.EMPTY);
    this.life.fill(0);
    this.shade.fill(0);
  }

  /** Turns everything upside down. */
  flip() {
    this.whole = null;
    const { width, height } = this;
    for (const layer of [this.cells, this.life, this.shade]) {
      for (let y = 0; y < height >> 1; y++) {
        const [top, bottom] = [y * width, (height - 1 - y) * width];
        const row = layer.slice(top, top + width);
        layer.copyWithin(top, bottom, bottom + width);
        layer.set(row, bottom);
      }
    }
  }

  /** Everything, with the parts that don't fit on the screen right now. */
  getWhole(): Grid {
    const { width, height } = this.whole ?? this;
    const whole = new World(
      Math.max(width, this.width),
      Math.max(height, this.height),
    );
    if (this.whole) whole.place(this.whole);
    whole.place(this);
    return whole;
  }

  open(grid: Grid) {
    this.clear();
    this.whole = grid;
    this.place(grid);
  }

  /** Changes the size without moving the floor or the middle. */
  resize(width: number, height: number) {
    const whole = this.getWhole();
    const { frame, onDiscover } = this;
    Object.assign(this, new World(width, height), { frame, onDiscover });
    this.open(whole);
  }

  /** Copies another grid in, standing on the floor in the middle. */
  private place(grid: Grid) {
    const offsetX = Math.trunc((this.width - grid.width) / 2);
    const offsetY = this.height - grid.height;
    for (let y = Math.max(0, offsetY); y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        const fromX = x - offsetX;
        if (fromX < 0 || fromX >= grid.width) continue;
        const from = (y - offsetY) * grid.width + fromX;
        const to = y * this.width + x;
        this.cells[to] = grid.cells[from];
        this.life[to] = grid.life[from];
        this.shade[to] = grid.shade[from];
      }
    }
  }
}

const ONLY = MATERIALS.map((_, material) =>
  Uint8Array.from(MATERIALS, (_info, other) => (other === material ? 1 : 0)),
);
