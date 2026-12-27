import {
  IS_EXPLOSIVE,
  IS_FUEL,
  IS_GREEN,
  IS_HOT,
  IS_WATERY,
  Material,
} from "../materials";
import { flow, rise } from "../movement";
import { FUSE_BURN_FRAMES, ignite, SEED_EMBER, WOOD_EMBER } from "../reactions";
import { randomInt, type World } from "../world";

/** Chance per frame that a flame spreads to what it touches. */
function getCatchChance(material: number) {
  if (IS_EXPLOSIVE[material] || material === Material.FUSE) return 1;
  if (IS_GREEN[material] || material === Material.SEED) return 0.21;
  if (material === Material.OIL) return 0.38;
  if (material === Material.COAL) return 0.07;
  return material === Material.WOOD ? 0.05 : 0;
}

export function updateFire(world: World, x: number, y: number, index: number) {
  const water = world.findIn(x, y, IS_WATERY);
  if (water !== -1) {
    world.set(water, Material.STEAM, 90 + randomInt(80));
    world.set(index, Material.SMOKE, 35 + randomInt(40));
    world.onDiscover?.("steam");
    return;
  }
  world.forEachNeighbor(x, y, (neighbor) => {
    const chance = getCatchChance(world.cells[neighbor]);
    if (chance > 0 && Math.random() < chance) ignite(world, neighbor);
  });
  // An explosion next door may have taken this flame with it.
  if (world.cells[index] !== Material.FIRE) return;

  const isWood = (world.life[index] & WOOD_EMBER) !== 0;
  let isSeed = (world.life[index] & SEED_EMBER) !== 0;
  let left = world.life[index] & ~(WOOD_EMBER | SEED_EMBER);
  if (left === 0) left = 35 + randomInt(65);
  left--;
  if (left <= 42) isSeed = false;
  world.life[index] =
    left | (isSeed ? SEED_EMBER : 0) | (isWood ? WOOD_EMBER : 0);

  if (left === 0 || Math.random() < (isWood ? 0.003 : 0.012)) {
    if (Math.random() < 0.72) {
      world.set(index, Material.SMOKE, 45 + randomInt(90));
    } else {
      world.set(index, Material.EMPTY);
    }
    return;
  }
  // Embers burn where they are, and flames rise.
  if (!isSeed && !isWood) rise(world, x, y);
}

export function updateLava(world: World, x: number, y: number, index: number) {
  const water = world.findIn(x, y, IS_WATERY);
  if (water !== -1) {
    world.set(water, Material.STEAM, 100 + randomInt(80));
    world.set(index, Material.STONE);
    world.onDiscover?.("stone");
    return;
  }
  world.forEachNeighbor(x, y, (neighbor) => {
    const material = world.cells[neighbor];
    if (IS_FUEL[material] || material === Material.WOOD) {
      ignite(world, neighbor);
    } else if (material === Material.SAND && Math.random() < 0.04) {
      world.set(neighbor, Material.GLASS);
      world.onDiscover?.("glass");
    }
  });
  const isStill = world.cells[index] === Material.LAVA;
  if (isStill && world.frame % 3 === 0) flow(world, x, y);
}

/** Metal keeps its heat in its life, and passes nearly all of it along. */
export const METAL_HEAT = 160;

export function updateMetal(world: World, x: number, y: number, index: number) {
  const { life, cells, width } = world;
  let warmth = life[index];
  // Straight neighbors are enough, and there can be a lot of metal.
  for (const neighbor of [
    x > 0 ? index - 1 : index,
    x < width - 1 ? index + 1 : index,
    index - width,
    index + width,
  ]) {
    if (cells[neighbor] === Material.METAL && life[neighbor] > warmth) {
      warmth = life[neighbor];
    }
  }
  const isHeated = world.findIn(x, y, IS_HOT) !== -1;
  if (isHeated) life[index] = METAL_HEAT;
  else if (warmth > 0) {
    // Always a bit less than the warmest neighbor, so it does cool down.
    const isWet = world.findIn(x, y, IS_WATERY) !== -1;
    life[index] = Math.max(0, warmth - (isWet ? 12 : 1));
  }

  if (life[index] <= 24) return;
  const fuel = world.findIn(x, y, IS_FUEL);
  if (fuel === -1 || Math.random() >= 0.1) return;
  ignite(world, fuel);
  if (!isHeated) world.onDiscover?.("conduction");
}

export function updateFuse(world: World, x: number, y: number, index: number) {
  if (world.life[index] === 0) {
    if (world.findIn(x, y, IS_HOT) !== -1) ignite(world, index);
    return;
  }
  const charge = world.findIn(x, y, IS_EXPLOSIVE);
  if (charge !== -1) {
    ignite(world, charge);
    return;
  }
  world.forEachNeighbor(x, y, (neighbor) => {
    const isFresh =
      world.cells[neighbor] === Material.FUSE && world.life[neighbor] === 0;
    if (!isFresh) return;
    world.life[neighbor] = FUSE_BURN_FRAMES;
    world.endTurn(neighbor);
  });
  world.life[index]--;
  if (world.life[index] === 0) world.set(index, Material.EMPTY);
}
