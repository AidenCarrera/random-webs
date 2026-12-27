import {
  distance,
  isWater,
  TINE_GAP,
  type Garden,
  type Item,
  type Mark,
  type Point,
} from "./garden";
import { ITEMS } from "./items";

/** One press, from start to finish. Both return the garden as it is by then. */
export type Gesture = {
  /** `slide` is how far the pointer went to the right, in pixels. */
  move: (point: Point, item: Item | null, slide?: number) => Garden;
  end: () => Garden;
};

const POINT_GAP = 0.15;
const TURN_PER_PIXEL = 0.012;
const PUDDLE_WIDTH = 2.6;
/** How far apart scattered things are, compared to their size. */
const SCATTER_GAP = 0.55;
/** Evens out a shaky hand. */
const STEADINESS = 0.45;

const isStranded = (marks: Mark[], { kind, x, z }: Item) =>
  ITEMS[kind].floats === true && !isWater(marks, [x, z]);

/** Adds or moves an item. Things that float bring their own puddle. */
function put({ items, marks }: Garden, item: Item): Garden {
  const puddle: Mark = {
    kind: "water",
    points: [[item.x, item.z]],
    width: PUDDLE_WIDTH * item.size,
  };
  return {
    items: [...items.filter(({ id }) => id !== item.id), item],
    marks: isStranded(marks, item) ? [...marks, puddle] : marks,
  };
}

export function carry(garden: Garden, item: Item, start: Point): Gesture {
  let latest = garden;
  return {
    move([x, z]) {
      latest = put(garden, {
        ...item,
        x: item.x + x - start[0],
        z: item.z + z - start[1],
      });
      return latest;
    },
    end: () => latest,
  };
}

/** Turns something on its spot, like a pot on a wheel. */
export function turn(garden: Garden, item: Item): Gesture {
  let latest = garden;
  let turned = item.turn;
  return {
    move(_point, _item, slide = 0) {
      turned += slide * TURN_PER_PIXEL;
      latest = {
        ...garden,
        items: garden.items.map((other) =>
          other.id === item.id ? { ...item, turn: turned } : other,
        ),
      };
      return latest;
    },
    end: () => latest,
  };
}

/** Large things follow the pointer. Small ones get scattered along the way. */
export function plant(
  garden: Garden,
  point: Point,
  create: (point: Point) => Item,
): Gesture {
  let item = create(point);
  let latest = put(garden, item);
  return {
    move(next) {
      if (!ITEMS[item.kind].isScattered) {
        latest = put(garden, { ...item, x: next[0], z: next[1] });
      } else if (distance([item.x, item.z], next) > item.size * SCATTER_GAP) {
        item = create(next);
        latest = put(latest, item);
      }
      return latest;
    },
    end: () => latest,
  };
}

type Ring = Extract<Mark, { kind: "ring" }>;

/** Whether something was raked or swept across a ring later on. */
const isCovered = (marks: Mark[], ring: Ring) =>
  marks
    .slice(marks.indexOf(ring) + 1)
    .some(
      (mark) =>
        (mark.kind === "rake" || mark.kind === "smooth") &&
        mark.points.some(
          (point) => distance(point, ring.center) < ring.radius + ring.width,
        ),
    );

/** A ring just outside the ones that are already around a spot. */
function getNextRing(
  marks: Mark[],
  point: Point,
  ringWidth: number,
  item: Item | null,
  foot: number,
): Ring {
  const outermost = marks
    .filter((mark) => mark.kind === "ring")
    .filter(({ center, radius, width }) =>
      item
        ? distance(center, [item.x, item.z]) < 0.3
        : distance(center, point) < radius + width,
    )
    .filter((ring) => !isCovered(marks, ring))
    .toSorted((a, b) => a.radius - b.radius)
    .at(-1);
  const ring = { kind: "ring", width: ringWidth } as const;
  if (outermost) {
    const { center, radius, width } = outermost;
    return { ...ring, center, radius: radius + width };
  }
  return item
    ? { ...ring, center: [item.x, item.z], radius: foot + 0.08 }
    : { ...ring, center: point, radius: TINE_GAP };
}

type RakeOptions = {
  width: number;
  isWavy: boolean;
  /** What was under the rake at first, and how much room it takes up. */
  item: Item | null;
  foot: number;
};

/** Dragging rakes a line. Pressing one spot rakes a ring around it. */
export function rake(
  { items, marks }: Garden,
  start: Point,
  { width, isWavy, item, foot }: RakeOptions,
): Gesture {
  let points = [start];
  let head = start;
  const getGarden = (): Garden => {
    const line = [...points, head];
    const mark: Mark = { kind: "rake", points: line, width, isWavy };
    return { items, marks: points.length > 1 ? [...marks, mark] : marks };
  };
  return {
    move([x, z]) {
      head = [
        head[0] + (x - head[0]) * STEADINESS,
        head[1] + (z - head[1]) * STEADINESS,
      ];
      if (distance(head, points.at(-1)!) > POINT_GAP)
        points = [...points, head];
      return getGarden();
    },
    end() {
      if (points.length > 1) return getGarden();
      const ring = getNextRing(marks, start, width, item, foot);
      return { items, marks: [...marks, ring] };
    },
  };
}

/** Pours water, or smooths the sand and fills in the water on the way. */
export function spread(
  { items, marks }: Garden,
  start: Point,
  kind: "water" | "smooth",
  width: number,
): Gesture {
  let points = [start];
  const getMarks = (): Mark[] => [...marks, { kind, points, width }];
  return {
    move(point) {
      if (distance(point, points.at(-1)!) > POINT_GAP) {
        points = [...points, point];
      }
      return { items, marks: getMarks() };
    },
    end() {
      const after = getMarks();
      return {
        // Fish and lotuses leave together with their water.
        items: items.filter((item) => !isStranded(after, item)),
        marks: after,
      };
    },
  };
}

/** Removes everything the shovel touches. */
export function dig(garden: Garden, first: Item): Gesture {
  let { items } = garden;
  const remove = (item: Item | null) => {
    if (item) items = items.filter(({ id }) => id !== item.id);
    return { ...garden, items };
  };
  remove(first);
  return { move: (_, item) => remove(item), end: () => remove(null) };
}
