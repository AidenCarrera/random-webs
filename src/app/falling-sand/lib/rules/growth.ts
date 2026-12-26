import { IS_GREEN, Material } from "../materials";
import { fallAsPowder } from "../movement";
import { randomInt, type World } from "../world";

/** A sprout's life holds how far it still has to grow, and a pause. */
const PAUSE_BITS = 4;
const PAUSE_FRAMES = 12;

const getHeight = () => 10 + randomInt(9);

const toSproutLife = (height: number) => (height << PAUSE_BITS) | PAUSE_FRAMES;

/** Keeps stems from growing side by side. */
function clearSeeds(world: World, x: number, y: number, radius: number) {
  world.forEachWithin(x, y, radius, (index) => {
    if (world.cells[index] === Material.SEED) world.set(index, Material.EMPTY);
  });
}

export function updatePlant(world: World, x: number, y: number) {
  if (Math.random() > 0.038) return;
  const water = world.find(x, y, Material.WATER);
  if (water === -1) return;
  const hasSoil = world.find(x, y, Material.DIRT) !== -1;
  if (!hasSoil && Math.random() > 0.58) return;

  // Up or to a side, but never down.
  const targetX = x + randomInt(3) - 1;
  const targetY = targetX === x ? y - 1 : y - randomInt(2);
  if (!world.isInside(targetX, targetY)) return;
  const target = targetY * world.width + targetX;
  const material = world.cells[target];
  if (material === Material.EMPTY || material === Material.DIRT) {
    world.set(target, Material.PLANT);
  }
  if (Math.random() < 0.08) world.set(water, Material.EMPTY);
}

/** Frames until a seed sprouts where it is, or 0 for never. */
function getSproutingTime(world: World, x: number, y: number) {
  const soil = world.at(x, y + 1);
  if (world.findIn(x, y, IS_GREEN) !== -1 || soil === Material.MUD) return 28;
  if (soil === Material.DIRT) return 55;
  return world.find(x, y, Material.WATER) === -1 ? 0 : 110;
}

export function updateSeed(world: World, x: number, y: number, index: number) {
  const time = getSproutingTime(world, x, y);
  if (time === 0) {
    world.life[index] = 0;
    fallAsPowder(world, x, y);
    return;
  }
  world.life[index]++;
  if (world.life[index] < time) {
    const isInWater = time === 110;
    if (isInWater) fallAsPowder(world, x, y);
    return;
  }

  if (world.findIn(x, y, IS_GREEN) !== -1) {
    clearSeeds(world, x, y, 1);
    world.set(index, Material.SPROUT, toSproutLife(getHeight()));
    return;
  }
  const tip = index - world.width;
  if (tip < 0 || world.cells[tip] !== Material.EMPTY) {
    // Nothing grows under water, so it sinks to where something might.
    fallAsPowder(world, x, y);
    return;
  }
  clearSeeds(world, x, y, 2);
  world.set(index, Material.PLANT);
  world.set(tip, Material.SPROUT, toSproutLife(getHeight() - 1));
}

export function updateSprout(
  world: World,
  x: number,
  y: number,
  index: number,
) {
  const { life, cells, width } = world;
  const pause = life[index] & (2 ** PAUSE_BITS - 1);
  if (pause > 0) {
    life[index]--;
    return;
  }

  const left = life[index] >> PAUSE_BITS;
  clearSeeds(world, x, y - 1, 1);
  const lean = left % 3 === 0 ? (Math.random() < 0.5 ? -1 : 1) : 0;
  const column = [x + lean, x].find(
    (option) =>
      world.isInside(option, y - 1) &&
      cells[(y - 1) * width + option] === Material.EMPTY,
  );
  if (left === 0 || column === undefined) {
    world.set(index, Material.FLOWER);
    world.onDiscover?.("bloom");
    return;
  }

  world.set(index, Material.PLANT);
  world.set((y - 1) * width + column, Material.SPROUT, toSproutLife(left - 1));
  if (left > 2 && left % 3 === 0) growBranch(world, column, y - 1, left);
}

function growBranch(world: World, x: number, y: number, left: number) {
  const direction = left % 2 === 0 ? -1 : 1;
  const length = 2 + randomInt(3);
  let tip = -1;
  for (let step = 1; step <= length; step++) {
    const column = x + direction * step;
    const row = y + (step >> 1);
    const isFree =
      world.isInside(column, row) && world.at(column, row) === Material.EMPTY;
    if (!isFree) break;
    tip = row * world.width + column;
    world.set(tip, Material.PLANT);
  }
  if (tip !== -1) world.set(tip, Material.FLOWER);
}
