import { Grid, STRIDE } from "./grid";
import type { Rules } from "./rules";
import type { Settings } from "./settings";
import { WALL_REACH, Walls } from "./walls";

export const COLOR_COUNT = 6;

/** Boids leave the screen completely before they come back on the other side. */
const WRAP_MARGIN = 10;
const BOUNCE_MARGIN = 6;

const WANDER_LIMIT = 0.7;
const WANDER_CHANGE = 0.09;
const WANDER_FORCE = 0.22;
const SPEED_KEPT = 0.996;
const MIN_WEIGHT = 0.02;

const POINTER_REACH = 280;
const POINTER_FORCE = 0.19;
const WALL_FORCE = 0.5;
const WALL_MARGIN = 9;

const HAWK_SIGHT = 320;
const HAWK_REACH = 120;
const HAWK_FORCE = 0.55;
const HAWK_AGILITY = 0.05;

export type Pointer = {
  x: number;
  y: number;
  /** 1 draws boids in, -1 drives them off, and 0 leaves them alone. */
  pull: number;
};

/** Which rows or columns to search, without going around to one twice. */
function getOffsets(cells: number, hasBounce: boolean) {
  if (hasBounce || cells >= 3) return [-1, 0, 1];
  return cells === 2 ? [0, 1] : [0];
}

/** Craig Reynolds' boids. Speeds are in pixels per sixtieth of a second. */
export class Flock {
  count = 0;
  x = new Float32Array(0);
  y = new Float32Array(0);
  vx = new Float32Array(0);
  vy = new Float32Array(0);
  /** Where each boid was a step ago. */
  lastX = new Float32Array(0);
  lastY = new Float32Array(0);
  size = new Float32Array(0);
  color = new Uint8Array(0);
  private wander = new Float32Array(0);

  readonly walls = new Walls();
  hawk = { x: -100, y: -100, vx: 2, vy: 1, lastX: -100, lastY: -100 };
  /** How many others a boid saw in the last step, on average. */
  neighbors = 0;
  private steps = 0;
  private grid = new Grid();

  constructor(
    private width: number,
    private height: number,
  ) {
    this.walls.resize(width, height, 1, 1);
  }

  /** Keeps everything on screen when the window changes. */
  resize(width: number, height: number) {
    const scaleX = width / this.width;
    const scaleY = height / this.height;
    for (let i = 0; i < this.count; i++) {
      this.lastX[i] = this.x[i] *= scaleX;
      this.lastY[i] = this.y[i] *= scaleY;
    }
    this.walls.resize(width, height, scaleX, scaleY);
    this.width = width;
    this.height = height;
  }

  restart() {
    this.count = 0;
  }

  scatter() {
    for (let i = 0; i < this.count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 3 + Math.random() * 4;
      this.vx[i] = Math.cos(angle) * speed;
      this.vy[i] = Math.sin(angle) * speed;
    }
  }

  /** Adds or removes boids to match. */
  populate({ count, minSpeed, maxSpeed }: Rules) {
    const speed = (minSpeed + maxSpeed) / 2;
    if (count > this.x.length) this.grow(count);
    for (let i = this.count; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      this.lastX[i] = this.x[i] = Math.random() * this.width;
      this.lastY[i] = this.y[i] = Math.random() * this.height;
      this.vx[i] = Math.cos(angle) * speed;
      this.vy[i] = Math.sin(angle) * speed;
      this.size[i] = 5.2 + Math.random() * 3.2;
      this.color[i] = Math.floor(Math.random() * COLOR_COUNT);
      this.wander[i] = (Math.random() - 0.5) * 0.4;
    }
    this.count = count;
  }

  /** `time` is in sixtieths of a second. */
  step(time: number, settings: Settings, pointer: Pointer) {
    const { rules, hasBounce, hasHawk, isSplitByColor } = settings;
    const { vision, attention, steering, minSpeed, maxSpeed } = rules;
    const { alignment, cohesion, separation } = rules;
    this.populate(rules);
    this.steps++;
    const { count, width, height, grid, walls, hawk } = this;
    const { x, y, vx, vy, lastX, lastY, color, wander } = this;

    grid.fill(count, [x, y, vx, vy], color, width, height, vision);
    const { sorted, starts, cells, columns, rows } = grid;
    const columnOffsets = getOffsets(columns, hasBounce);
    const rowOffsets = getOffsets(rows, hasBounce);
    // A boid stops looking once it has seen enough, so always starting from
    // the same corner would pull the whole flock that way.
    const searches = [
      { rowOffsets, columnOffsets },
      { rowOffsets: rowOffsets.toReversed(), columnOffsets },
      { rowOffsets, columnOffsets: columnOffsets.toReversed() },
      {
        rowOffsets: rowOffsets.toReversed(),
        columnOffsets: columnOffsets.toReversed(),
      },
    ];
    const visionSquared = vision * vision;
    const personal = getPersonalSpace(vision, separation);
    const personalSquared = personal * personal;
    // Multiplying is quicker than dividing, and this runs for every pair.
    const perVision = 1 / vision;
    const perPersonal = personal > 0 ? 1 / personal : 0;
    // With solid edges there is nothing to see across them.
    const halfWidth = hasBounce ? Infinity : width / 2;
    const halfHeight = hasBounce ? Infinity : height / 2;
    let seen = 0;

    /** The force that turns a velocity toward a direction, at full speed. */
    let forceX = 0;
    let forceY = 0;
    const steer = (dx: number, dy: number, i: number, weight: number) => {
      const length = Math.sqrt(dx * dx + dy * dy);
      if (length < 0.0001) return;
      const turnX = (dx / length) * maxSpeed - vx[i];
      const turnY = (dy / length) * maxSpeed - vy[i];
      const turn = Math.sqrt(turnX * turnX + turnY * turnY);
      const scale = turn > steering ? (steering / turn) * weight : weight;
      forceX += turnX * scale;
      forceY += turnY * scale;
    };

    /** Pushes a boid toward a spot, or away from it when negative. */
    const pushTo = (
      spot: { x: number; y: number },
      i: number,
      reach: number,
      strength: number,
    ) => {
      const dx = spot.x - x[i];
      const dy = spot.y - y[i];
      const distance = Math.sqrt(dx * dx + dy * dy);
      if (distance < 1 || distance > reach) return;
      const force = ((1 - distance / reach) * strength) / distance;
      forceX += dx * force;
      forceY += dy * force;
    };

    for (let i = 0; i < count; i++) {
      const boidX = x[i];
      const boidY = y[i];
      const boidColor = color[i];
      const column = cells[i] % columns;
      const row = (cells[i] - column) / columns;
      let headingX = 0;
      let headingY = 0;
      let centerX = 0;
      let centerY = 0;
      let awayX = 0;
      let awayY = 0;
      let weights = 0;
      let neighbors = 0;

      const order = searches[(i + this.steps) % searches.length];
      search: for (const rowOffset of order.rowOffsets) {
        const otherRow = row + rowOffset;
        if (hasBounce && (otherRow < 0 || otherRow >= rows)) continue;
        for (const columnOffset of order.columnOffsets) {
          const otherColumn = column + columnOffset;
          if (hasBounce && (otherColumn < 0 || otherColumn >= columns)) {
            continue;
          }
          const cell =
            ((otherRow + rows) % rows) * columns +
            ((otherColumn + columns) % columns);
          const end = starts[cell + 1] * STRIDE;
          for (let slot = starts[cell] * STRIDE; slot < end; slot += STRIDE) {
            let dx = sorted[slot] - boidX;
            let dy = sorted[slot + 1] - boidY;
            // The way around the edge may be shorter.
            if (dx > halfWidth) dx -= width;
            else if (dx < -halfWidth) dx += width;
            if (dy > halfHeight) dy -= height;
            else if (dy < -halfHeight) dy += height;
            const squared = dx * dx + dy * dy;
            // Zero is most likely the boid itself.
            if (squared === 0 || squared > visionSquared) continue;

            const distance = Math.sqrt(squared);
            if (squared < personalSquared) {
              const nearness = 1 - distance * perPersonal;
              const weight = (nearness * nearness) / distance;
              awayX -= dx * weight;
              awayY -= dy * weight;
            }
            if (!isSplitByColor || sorted[slot + 4] === boidColor) {
              const closeness = 1 - distance * perVision;
              const weight = closeness > MIN_WEIGHT ? closeness : MIN_WEIGHT;
              headingX += sorted[slot + 2] * weight;
              headingY += sorted[slot + 3] * weight;
              centerX += dx * weight;
              centerY += dy * weight;
              weights += weight;
            }
            if (++neighbors >= attention) break search;
          }
        }
      }
      seen += neighbors;

      const change = (Math.random() - 0.5) * WANDER_CHANGE;
      wander[i] = clamp(wander[i] + change, -WANDER_LIMIT, WANDER_LIMIT);
      const angle = Math.atan2(vy[i], vx[i]) + wander[i];
      forceX = Math.cos(angle) * steering * WANDER_FORCE;
      forceY = Math.sin(angle) * steering * WANDER_FORCE;

      if (weights > 0) {
        steer(headingX, headingY, i, alignment);
        steer(centerX, centerY, i, cohesion);
      }
      steer(awayX, awayY, i, separation);

      if (pointer.pull !== 0) {
        pushTo(pointer, i, POINTER_REACH, POINTER_FORCE * pointer.pull);
      }
      if (hasHawk) pushTo(hawk, i, HAWK_REACH, -HAWK_FORCE);

      let nextVx = (vx[i] + forceX * time) * SPEED_KEPT;
      let nextVy = (vy[i] + forceY * time) * SPEED_KEPT;

      const wall = walls.find(boidX, boidY);
      if (wall) {
        const force = wall.closeness ** 2 * WALL_FORCE * maxSpeed * time;
        nextVx += wall.awayX * force;
        nextVy += wall.awayY * force;
      }
      const speed = Math.sqrt(nextVx * nextVx + nextVy * nextVy) || 0.0001;
      const scale = clamp(speed, minSpeed, maxSpeed) / speed;
      vx[i] = nextVx * scale;
      vy[i] = nextVy * scale;
      if (wall) {
        const { closeness, awayX: outX, awayY: outY } = wall;
        // Nothing gets to the wall itself, however fast it comes in.
        const room = (1 - closeness) * WALL_REACH - WALL_MARGIN;
        const speedIn = -(vx[i] * outX + vy[i] * outY);
        const excess = Math.max(0, speedIn - Math.max(0, room) / time);
        vx[i] += outX * excess;
        vy[i] += outY * excess;
      }
      lastX[i] = boidX;
      lastY[i] = boidY;
      x[i] = boidX + vx[i] * time;
      y[i] = boidY + vy[i] * time;
      if (hasBounce) this.bounce(i);
      else this.wrap(i);
    }

    this.neighbors = count > 0 ? seen / count : 0;
    if (hasHawk) this.hunt(time, maxSpeed);
  }

  /** Chases the middle of whatever the hawk can see. */
  private hunt(time: number, maxSpeed: number) {
    const { hawk, x, y, count, width, height } = this;
    let targetX = 0;
    let targetY = 0;
    let weights = 0;
    for (let i = 0; i < count; i++) {
      const dx = x[i] - hawk.x;
      const dy = y[i] - hawk.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      const isAhead = dx * hawk.vx + dy * hawk.vy > 0;
      if (distance > HAWK_SIGHT || !isAhead) continue;
      const weight = 1 - distance / HAWK_SIGHT;
      targetX += dx * weight;
      targetY += dy * weight;
      weights += weight;
    }
    if (weights === 0) {
      targetX = width / 2 - hawk.x;
      targetY = height / 2 - hawk.y;
    }
    const length = Math.hypot(targetX, targetY) || 1;
    const speed = maxSpeed * 1.25;
    const turn = 1 - (1 - HAWK_AGILITY) ** time;
    hawk.vx += ((targetX / length) * speed - hawk.vx) * turn;
    hawk.vy += ((targetY / length) * speed - hawk.vy) * turn;
    hawk.lastX = hawk.x;
    hawk.lastY = hawk.y;
    hawk.x += hawk.vx * time;
    hawk.y += hawk.vy * time;
  }

  private wrap(i: number) {
    const { x, y, lastX, lastY, width, height } = this;
    const nextX = wrapAround(x[i], width);
    const nextY = wrapAround(y[i], height);
    if (nextX === x[i] && nextY === y[i]) return;
    // No trail across the whole screen.
    lastX[i] = x[i] = nextX;
    lastY[i] = y[i] = nextY;
  }

  private bounce(i: number) {
    const { x, y, vx, vy, width, height } = this;
    const right = width - BOUNCE_MARGIN;
    const bottom = height - BOUNCE_MARGIN;
    if (x[i] < BOUNCE_MARGIN) vx[i] = Math.abs(vx[i]);
    else if (x[i] > right) vx[i] = -Math.abs(vx[i]);
    if (y[i] < BOUNCE_MARGIN) vy[i] = Math.abs(vy[i]);
    else if (y[i] > bottom) vy[i] = -Math.abs(vy[i]);
    x[i] = clamp(x[i], BOUNCE_MARGIN, right);
    y[i] = clamp(y[i], BOUNCE_MARGIN, bottom);
  }

  private grow(count: number) {
    const enlarge = (old: Float32Array<ArrayBuffer>) => {
      const next = new Float32Array(count);
      next.set(old);
      return next;
    };
    this.x = enlarge(this.x);
    this.y = enlarge(this.y);
    this.vx = enlarge(this.vx);
    this.vy = enlarge(this.vy);
    this.lastX = enlarge(this.lastX);
    this.lastY = enlarge(this.lastY);
    this.size = enlarge(this.size);
    this.wander = enlarge(this.wander);
    const color = new Uint8Array(count);
    color.set(this.color);
    this.color = color;
  }
}

/** How close is too close. */
export const getPersonalSpace = (vision: number, separation: number) =>
  vision * separation * 0.3;

const clamp = (value: number, min: number, max: number) =>
  value < min ? min : value > max ? max : value;

const wrapAround = (value: number, size: number) => {
  if (value < -WRAP_MARGIN) return size + WRAP_MARGIN;
  return value > size + WRAP_MARGIN ? -WRAP_MARGIN : value;
};
