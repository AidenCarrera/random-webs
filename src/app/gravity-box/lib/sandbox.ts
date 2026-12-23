import Matter from "matter-js";

import {
  DEFAULT_SETTINGS,
  FRAME,
  limitLength,
  type Point,
  type Settings,
  type Size,
} from "./settings";
import { scalePoints, SHAPES, toPath, type ShapeKind } from "./shapes";

const { Bodies, Body, Composite, Engine, Query, Vertices } = Matter;

const COLORS = ["#ff006e", "#8338ec", "#3a86ff", "#fb5607", "#ffbe0b"];
const FRAME_COLOR = "#475569";
const FLOOR_COLOR = "#0a1020";
const FRAME_RADIUS = 18;

const STARTING_SHAPES = 40;
// Past either limit, each new shape replaces the oldest ones. Boxes packed any
// fuller than this can't keep shapes from overlapping.
const MAX_SHAPES = 300;
const MAX_FILL = 0.7;
const SPOT_ATTEMPTS = 24;

// Small steps are what keep fast shapes from sinking into each other.
const STEP_MS = 1000 / 240;
const FRAME_MS = 1000 / 60;
// Longer gaps are skipped, so a background tab doesn't have to catch up.
const MAX_FRAME_MS = 34;
const GROW_MS = 160;

// Speeds are in pixels per 60 Hz frame, like Matter's own.
const MAX_SPEED = 40;
const MAX_DRAG_SPEED = 30;
const PUSH_SPEED = 6;
const MAX_WALL_SPEED = 40;

// Once nothing has moved faster than this for a second, the box can rest.
const STILL_SPEED = 0.05;
const FRAMES_BEFORE_REST = 60;

// Overlaps this deep, in pixels, mean shapes are being squeezed.
const SQUEEZED_DEPTH = 3;

const WALL_DEPTH = 400;
// Longer than any screen, so walls only ever have to move.
const WALL_LENGTH = 10_000;
/** How far outside the box a wall can be grabbed. */
const WALL_GRIP = 40;

type Shape = {
  body: Matter.Body;
  color: string;
  size: number;
  path: string;
  /** Made from `path` on the first draw. */
  drawing?: Path2D;
  age: number;
};

type Grab = {
  shape: Shape;
  pointer: Point;
  /** From the pointer to the shape's center. */
  offset: Point;
};

export type Physics = Pick<Settings, "bounce" | "speed"> & { gravity: Point };
type NewShapes = Pick<Settings, "kinds" | "size" | "variety">;

const pick = <T>(items: readonly T[]) =>
  items[Math.floor(Math.random() * items.length)];

/** Random, from `-range / 2` to `range / 2`. */
const spread = (range: number) => (Math.random() - 0.5) * range;

const clamp = (value: number, limit: number) =>
  Math.max(-limit, Math.min(limit, value));

function createBody(kind: ShapeKind, size: number) {
  const parts = SHAPES[kind].parts.map((part) => {
    const vertices = scalePoints(part, size);
    return Body.create({ position: Vertices.centre(vertices), vertices });
  });
  return parts.length > 1 ? Body.create({ parts }) : parts[0];
}

/** The box and its shapes. Positions are measured from the box's center. */
export class Sandbox {
  private engine = Engine.create({
    positionIterations: 8,
    velocityIterations: 8,
  });
  private size: Size = { width: 0, height: 0 };
  private gravity: Point = { x: 0, y: 1 };
  private shapes: Shape[] = [];
  /** The shape under each pointer that is holding one. */
  private grabs = new Map<number, Grab>();
  private lag = 0;
  private stillFrames = 0;

  private walls = [
    { x: -1, y: 0 },
    { x: 1, y: 0 },
    { x: 0, y: -1 },
    { x: 0, y: 1 },
  ].map((side) => ({
    side,
    body: Bodies.rectangle(
      0,
      0,
      side.x ? WALL_DEPTH : WALL_LENGTH,
      side.y ? WALL_DEPTH : WALL_LENGTH,
      { isStatic: true },
    ),
  }));

  constructor() {
    Composite.add(
      this.engine.world,
      this.walls.map(({ body }) => body),
    );
  }

  /** Call after any change that could set shapes moving again. */
  wake() {
    this.stillFrames = 0;
  }

  private get bodies() {
    return this.shapes.map(({ body }) => body);
  }

  /**
   * Adds a shape in the first free spot out of a few suggestions, or not at all
   * when there is none.
   */
  private insert(
    { kinds, size: average, variety }: NewShapes,
    suggestSpot: (attempt: number) => Point,
  ) {
    const kind = pick(kinds);
    const size = Math.max(10, average * (1 + spread(2) * (variety / 100)));
    const body = createBody(kind, size);
    Body.setAngle(body, spread(Math.PI / 2));

    const isBlocked = () => Query.collides(body, this.bodies).length > 0;
    let attempt = 0;
    do {
      if (attempt === SPOT_ATTEMPTS) return;
      Body.setPosition(body, suggestSpot(attempt++ / SPOT_ATTEMPTS));
    } while (isBlocked());

    Composite.add(this.engine.world, body);
    this.shapes.push({
      body,
      color: pick(COLORS),
      size,
      path: toPath(kind, size),
      age: 0,
    });
    this.removeExcess();
    this.wake();
  }

  private randomSpot(): Point {
    const { width, height } = this.size;
    return { x: spread(width * 0.85), y: spread(height * 0.85) };
  }

  private removeExcess() {
    const capacity = this.size.width * this.size.height * MAX_FILL;
    const isOverfull = () =>
      this.shapes.length > MAX_SHAPES ||
      this.shapes.reduce((sum, { size }) => sum + size ** 2, 0) > capacity;
    while (this.shapes.length > 1 && isOverfull()) this.remove(this.shapes[0]);
  }

  private remove(shape: Shape) {
    for (const [pointerId, grab] of this.grabs) {
      if (grab.shape === shape) this.grabs.delete(pointerId);
    }
    Composite.remove(this.engine.world, shape.body);
    this.shapes = this.shapes.filter((other) => other !== shape);
    this.wake();
  }

  /**
   * Drops a shape in from the side that gravity pulls away from, or anywhere
   * when there is no gravity.
   */
  addShape(options: NewShapes) {
    const { width, height } = this.size;
    const { x, y } = this.gravity;
    const inset = 10 + options.size / 2;

    this.insert(options, (attempt) => {
      if (x === 0 && y === 0) return this.randomSpot();

      // Later attempts look further from the edge.
      const reach = 1 - attempt * 1.6;
      return Math.abs(x) > Math.abs(y)
        ? {
            x: -Math.sign(x) * (width / 2 - inset) * reach,
            y: spread(height * 0.8),
          }
        : {
            x: spread(width * 0.8),
            y: -Math.sign(y) * (height / 2 - inset) * reach,
          };
    });
  }

  removeShape() {
    const newest = this.shapes.at(-1);
    if (newest) this.remove(newest);
  }

  throwShapes() {
    for (const { body } of this.shapes) {
      Body.setVelocity(body, { x: spread(50), y: spread(50) });
    }
    this.wake();
  }

  private shapeAt(point: Point) {
    const [body] = Query.point(this.bodies, point);
    return this.shapes.find((shape) => shape.body === body);
  }

  isOnShape(point: Point) {
    return this.shapeAt(point) !== undefined;
  }

  /** Which walls a point is on: -1 is left or top, 1 is right or bottom. */
  wallsAt({ x, y }: Point): Point {
    const { width, height } = this.size;
    const side = (offset: number, length: number) => {
      const depth = Math.abs(offset) - length / 2;
      return depth > 0 && depth < WALL_GRIP ? Math.sign(offset) : 0;
    };
    return { x: side(x, width), y: side(y, height) };
  }

  /** Returns false when there is no shape to grab. */
  grab(pointerId: number, pointer: Point) {
    const shape = this.shapeAt(pointer);
    if (!shape) return false;

    const { x, y } = shape.body.position;
    const offset = { x: x - pointer.x, y: y - pointer.y };
    this.grabs.set(pointerId, { shape, pointer, offset });
    this.wake();
    return true;
  }

  drag(pointerId: number, pointer: Point) {
    const grab = this.grabs.get(pointerId);
    if (!grab) return;
    grab.pointer = pointer;
    this.wake();
  }

  release(pointerId: number) {
    if (this.grabs.delete(pointerId)) this.wake();
  }

  /**
   * Advances by `ms`. The first call fills the box. Returns false at rest, when
   * there is nothing new to draw.
   */
  step(ms: number, box: Size, { gravity, bounce, speed }: Physics) {
    if (this.size.width === 0) this.fill(box);

    const isResizing =
      Math.abs(box.width - this.size.width) > 0.01 ||
      Math.abs(box.height - this.size.height) > 0.01;
    const isTurning =
      gravity.x !== this.gravity.x || gravity.y !== this.gravity.y;
    if (isResizing || isTurning) this.wake();
    if (this.stillFrames > FRAMES_BEFORE_REST) return false;

    this.gravity = gravity;
    Object.assign(this.engine.gravity, gravity);

    const elapsed = (Math.min(ms, MAX_FRAME_MS) * speed) / 100;
    // Slow motion takes smaller steps rather than fewer, so it stays smooth.
    const stepMs = STEP_MS * Math.min(1, speed / 100);

    for (const shape of this.shapes) {
      shape.age += ms;
      shape.body.restitution = bounce / 100;
    }
    for (this.lag += elapsed; this.lag >= stepMs; this.lag -= stepMs) {
      this.moveWalls(box, stepMs / FRAME_MS);
      this.pullGrabs();
      this.limitSpeeds();
      Engine.update(this.engine, stepMs);
      this.keepShapesInside();
    }

    const isStill = this.shapes.every(
      ({ body }) => body.speed < STILL_SPEED && body.angularSpeed < STILL_SPEED,
    );
    this.stillFrames = isStill ? this.stillFrames + 1 : 0;
    return true;
  }

  private fill({ width, height }: Size) {
    this.size = { width, height };
    for (let i = 0; i < STARTING_SHAPES; i++) {
      this.insert(DEFAULT_SETTINGS, () => this.randomSpot());
    }
  }

  /** Whether shapes are being pressed together, or only `body` if given. */
  private isSqueezed(body?: Matter.Body) {
    const pairs = this.engine.pairs.list as Matter.Pair[];
    return pairs.some(
      ({ isActive, collision: { depth, parentA, parentB } }) =>
        isActive &&
        depth > SQUEEZED_DEPTH &&
        (!body || body === parentA || body === parentB),
    );
  }

  /** Eases toward the box's new size, shoving any shapes in the way. */
  private moveWalls(box: Size, frames: number) {
    // Shapes that have nowhere left to go hold the walls back.
    const isPacked = this.isSqueezed();
    const ease = (from: number, to: number) => {
      const change = clamp((to - from) * 0.5, 2 * MAX_WALL_SPEED) * frames;
      return isPacked && change < 0 ? from : from + change;
    };
    this.size = {
      width: ease(this.size.width, box.width),
      height: ease(this.size.height, box.height),
    };

    for (const { side, body } of this.walls) {
      const { x, y } = body.position;
      const position = {
        x: (side.x * (this.size.width + WALL_DEPTH)) / 2,
        y: (side.y * (this.size.height + WALL_DEPTH)) / 2,
      };
      Body.setPosition(body, position);
      Body.setVelocity(body, { x: position.x - x, y: position.y - y });
    }
  }

  private pullGrabs() {
    for (const { shape, pointer, offset } of this.grabs.values()) {
      const { body } = shape;
      const x = clamp(pointer.x + offset.x, this.size.width / 2);
      const y = clamp(pointer.y + offset.y, this.size.height / 2);
      const pull = {
        x: (x - body.position.x) * 0.35,
        y: (y - body.position.y) * 0.35,
      };
      // Easing off on contact pushes shapes aside instead of through them.
      const maxSpeed = this.isSqueezed(body) ? PUSH_SPEED : MAX_DRAG_SPEED;
      Body.setVelocity(body, limitLength(pull, maxSpeed));
      Body.setAngularVelocity(body, body.angularVelocity * 0.95);
    }
  }

  private limitSpeeds() {
    for (const { body } of this.shapes) {
      if (body.speed > MAX_SPEED) {
        Body.setVelocity(body, limitLength(body.velocity, MAX_SPEED));
      }
    }
  }

  private keepShapesInside() {
    /** How far a span sticks out past the walls on either side. */
    const excess = (from: number, to: number, limit: number) => {
      const out = Math.max(0, to - limit) + Math.min(0, from + limit);
      return Math.abs(out) > 1 ? out : 0;
    };

    const maxX = this.size.width / 2;
    const maxY = this.size.height / 2;
    for (const { body } of this.shapes) {
      const { min, max } = body.bounds;
      const isInside =
        min.x > -maxX && max.x < maxX && min.y > -maxY && max.y < maxY;
      if (isInside) continue;

      const xs = body.vertices.map(({ x }) => x);
      const ys = body.vertices.map(({ y }) => y);
      const x = excess(Math.min(...xs), Math.max(...xs), maxX);
      const y = excess(Math.min(...ys), Math.max(...ys), maxY);
      if (x || y) {
        const { position } = body;
        Body.setPosition(body, { x: position.x - x, y: position.y - y });
      }
    }
  }

  /** Expects the context's origin to be the box's center. */
  draw(ctx: CanvasRenderingContext2D) {
    const { width, height } = this.size;
    ctx.fillStyle = FLOOR_COLOR;
    ctx.fillRect(-width / 2, -height / 2, width, height);

    const held = new Set([...this.grabs.values()].map(({ shape }) => shape));
    for (const shape of this.shapes) {
      if (!held.has(shape)) this.drawShape(ctx, shape);
    }

    ctx.strokeStyle = FRAME_COLOR;
    ctx.lineWidth = FRAME;
    ctx.beginPath();
    ctx.roundRect(
      -(width + FRAME) / 2,
      -(height + FRAME) / 2,
      width + FRAME,
      height + FRAME,
      FRAME_RADIUS,
    );
    ctx.stroke();

    // Held shapes lift off the rest.
    ctx.shadowColor = "rgb(0 0 0 / 0.6)";
    ctx.shadowBlur = 40;
    ctx.shadowOffsetY = 16;
    for (const shape of held) this.drawShape(ctx, shape, 1.1);
    ctx.shadowColor = "transparent";
  }

  private drawShape(ctx: CanvasRenderingContext2D, shape: Shape, scale = 1) {
    const { body, color, age } = shape;
    shape.drawing ??= new Path2D(shape.path);

    const grown = scale * Math.min(1, 0.3 + (0.7 * age) / GROW_MS);
    ctx.save();
    ctx.translate(body.position.x, body.position.y);
    ctx.rotate(body.angle);
    ctx.scale(grown, grown);
    ctx.fillStyle = color;
    ctx.fill(shape.drawing);
    // A thin gap between shapes that touch, so matching colors don't merge.
    ctx.strokeStyle = FLOOR_COLOR;
    ctx.lineWidth = 1.5;
    ctx.stroke(shape.drawing);
    ctx.restore();
  }
}
