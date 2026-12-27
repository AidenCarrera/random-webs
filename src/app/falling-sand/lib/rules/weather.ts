import { IS_HOT, IS_OPEN, Material } from "../materials";
import { fallAsPowder, rise } from "../movement";
import { randomInt, type World } from "../world";

const STEAM_FRAMES = 80;

/** Melts near heat, and otherwise freezes water it touches. True if melted. */
function meltOrFreeze(
  world: World,
  x: number,
  y: number,
  index: number,
  chance: number,
) {
  if (world.findIn(x, y, IS_HOT) !== -1) {
    world.set(index, Material.WATER);
    return true;
  }
  if (Math.random() < chance) {
    const water = world.find(x, y, Material.WATER);
    if (water !== -1) {
      world.set(water, Material.ICE);
      world.onDiscover?.("ice");
    }
  }
  return false;
}

export function updateIce(world: World, x: number, y: number, index: number) {
  meltOrFreeze(world, x, y, index, 0.005);
}

export function updateSnow(world: World, x: number, y: number, index: number) {
  if (!meltOrFreeze(world, x, y, index, 0.014)) fallAsPowder(world, x, y);
}

/** What steam turns into where it is, if anything. */
function getCondensation(world: World, x: number, y: number) {
  const above = world.at(x, y - 1);
  if (above === Material.METHANE) return Material.ACID;
  if (world.find(x, y, Material.ICE) !== -1) return Material.SNOW;
  return y === 0 || !IS_OPEN[above] ? Material.WATER : null;
}

export function updateSteam(world: World, x: number, y: number, index: number) {
  const { life, width } = world;
  if (life[index] === 0) life[index] = STEAM_FRAMES + randomInt(100);

  if (Math.random() < 0.006) {
    const condensation = getCondensation(world, x, y);
    if (condensation !== null) {
      if (condensation === Material.ACID) {
        world.set((y - 1) * width + x, Material.EMPTY);
        world.onDiscover?.("acidRain");
      } else if (condensation === Material.SNOW) {
        world.onDiscover?.("snow");
      }
      world.set(index, condensation);
      return;
    }
  }

  if (world.frame % 2 === 0) {
    life[index]--;
    if (life[index] === 0) {
      world.set(index, Material.EMPTY);
      return;
    }
  }
  rise(world, x, y);
}
