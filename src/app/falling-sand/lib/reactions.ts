import { IS_WATERY, Material, MATERIALS } from "./materials";
import { randomInt, type World } from "./world";

/** Kept in a fire's life, next to the time it has left. */
export const SEED_EMBER = 1 << 15;
export const WOOD_EMBER = 1 << 14;
export const FUSE_BURN_FRAMES = 4;

const MAX_CHAIN = 48;
/** Two blasts this many cells and frames apart count as one setting off another. */
const CHAIN_DISTANCE = 12;
const CHAIN_FRAMES = 60;
/** Blasts this big don't stop at stone and metal. */
const HUGE_BLAST = 32;

export function ignite(world: World, index: number) {
  const material = world.cells[index] as Material;
  const { blast, burns } = MATERIALS[material];
  if (blast !== undefined) {
    explode(world, index);
  } else if (material === Material.FUSE) {
    if (world.life[index] === 0) world.life[index] = FUSE_BURN_FRAMES;
    world.endTurn(index);
  } else if (material === Material.SEED) {
    world.set(index, Material.FIRE, SEED_EMBER | (58 + randomInt(20)));
  } else if (material === Material.WOOD) {
    world.set(index, Material.FIRE, WOOD_EMBER | (105 + randomInt(45)));
  } else if (burns) {
    world.set(index, Material.FIRE, 42 + randomInt(55));
  }
}

function resists(material: number, radius: number) {
  const isHuge = radius >= HUGE_BLAST;
  if (material === Material.METAL)
    return Math.random() > (isHuge ? 0.22 : 0.03);
  if (material === Material.STONE)
    return Math.random() > (isHuge ? 0.82 : 0.18);
  return false;
}

/** Blows up a cell, and every other charge in reach after it. */
export function explode(world: World, start: number) {
  const charges = [{ index: start, material: world.cells[start] }];
  const seen = new Set([start]);

  for (const charge of charges) {
    const radius = MATERIALS[charge.material].blast!;
    const centerX = charge.index % world.width;
    const centerY = Math.floor(charge.index / world.width);
    world.forEachWithin(centerX, centerY, radius, (index) => {
      const material = world.cells[index];
      const isCharge = MATERIALS[material].blast !== undefined;
      if (isCharge && !seen.has(index) && charges.length < MAX_CHAIN) {
        seen.add(index);
        charges.push({ index, material });
      }
      if (resists(material, radius)) return;

      const roll = Math.random();
      if (IS_WATERY[material] || material === Material.MUD) {
        world.set(index, Material.STEAM, 80 + randomInt(70));
      } else if (radius > 5) {
        if (roll < 0.68) world.set(index, Material.FIRE, 24 + randomInt(80));
        else world.set(index, Material.SMOKE, 70 + randomInt(100));
      } else if (roll < 0.38) {
        world.set(index, Material.FIRE, 10 + randomInt(21));
      } else if (roll < 0.58) {
        world.set(index, Material.SMOKE, 18 + randomInt(26));
      } else {
        world.set(index, Material.EMPTY);
      }
    });
  }

  const { index: last, frame } = world.lastBlast;
  const isRecent = world.frame - frame < CHAIN_FRAMES;
  const isChain = [...charges.map(({ index }) => index), last].some((index) => {
    const dx = (index % world.width) - (start % world.width);
    const isFar = Math.abs(dx) > CHAIN_DISTANCE;
    return isFar && (index !== last || isRecent);
  });
  if (isChain) world.onDiscover?.("chain");
  world.lastBlast = { index: start, frame: world.frame };
}
