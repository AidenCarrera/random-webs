import { IS_FOOD, IS_HOT, IS_OPEN, Material } from "../materials";
import { fallAsPowder } from "../movement";
import { randomInt, type World } from "../world";

/** Creatures keep the way they face in the last bit of their life. */
const FACES_RIGHT = 1;
/** Fish count up in the bits above it while they are out of water. */
const BREATH = 2;
const MAX_BREATH = 240 * BREATH;

const turn = (world: World, index: number) => {
  world.life[index] ^= FACES_RIGHT;
};

export function updateFish(world: World, x: number, y: number, index: number) {
  const { life, cells, width } = world;
  if (world.findIn(x, y, IS_HOT) !== -1) {
    world.set(index, Material.SMOKE);
    return;
  }
  const water = world.find(x, y, Material.WATER);
  if (water === -1) {
    life[index] += BREATH;
    if (life[index] > MAX_BREATH) world.set(index, Material.EMPTY);
    else fallAsPowder(world, x, y);
    return;
  }
  life[index] &= FACES_RIGHT;

  const food = world.findIn(x, y, IS_FOOD);
  if (food !== -1 && Math.random() < 0.06) {
    const isFull = Math.random() < 0.3;
    world.set(food, isFull ? Material.FISH : Material.WATER);
    if (isFull) world.onDiscover?.("spawn");
    return;
  }

  if (Math.random() > 0.4) return;
  const column = x + (life[index] & FACES_RIGHT ? 1 : -1);
  const row = y + (Math.random() < 0.25 ? randomInt(3) - 1 : 0);
  const to = row * width + column;
  if (world.isInside(column, row) && cells[to] === Material.WATER) {
    world.swap(index, to);
    if (Math.random() < 0.02) turn(world, to);
  } else {
    turn(world, index);
  }
}

const CAN_HOLD_ANTS = (material: number) =>
  !IS_OPEN[material] &&
  material !== Material.WATER &&
  material !== Material.ANT;

export function updateAnt(world: World, x: number, y: number, index: number) {
  const { life, cells, width } = world;
  if (world.findIn(x, y, IS_HOT) !== -1) {
    world.set(index, Material.SMOKE);
    return;
  }

  let hasGrip = y === world.height - 1;
  world.forEachNeighbor(x, y, (neighbor) => {
    hasGrip ||= CAN_HOLD_ANTS(cells[neighbor]);
  });
  if (!hasGrip) {
    fallAsPowder(world, x, y);
    return;
  }
  if (Math.random() > 0.35) return;

  const side = life[index] & FACES_RIGHT ? 1 : -1;
  // Hugs the ground, and climbs whatever is in the way.
  const steps = [
    [side, 1],
    [side, 0],
    [side, -1],
    [0, -1],
  ];
  for (const [dx, dy] of steps) {
    if (!world.isInside(x + dx, y + dy)) continue;
    const to = (y + dy) * width + x + dx;
    const material = cells[to];
    if (IS_FOOD[material] && Math.random() < 0.3) {
      world.move(index, to);
      return;
    }
    const digs = material === Material.DIRT && Math.random() < 0.12;
    if (digs) {
      // The dirt gets carried off, or tunnels would fill right back in.
      if (Math.random() < 0.6) world.move(index, to);
      else world.swap(index, to);
      world.onDiscover?.("tunnel");
      return;
    }
    if (material === Material.EMPTY) {
      world.move(index, to);
      if (Math.random() < 0.02) turn(world, to);
      return;
    }
  }
  if (Math.random() < 0.3) turn(world, index);
}
