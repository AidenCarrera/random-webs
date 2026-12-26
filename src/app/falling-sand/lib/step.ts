import { Material, MATERIALS } from "./materials";
import { fallAsPowder, flow } from "./movement";
import { updateAnt, updateFish } from "./rules/creatures";
import {
  updateAcid,
  updateCoal,
  updateDirt,
  updateMethane,
  updateMud,
  updateNitro,
  updateSalt,
  updateSmoke,
  updateTap,
} from "./rules/earth";
import { updatePlant, updateSeed, updateSprout } from "./rules/growth";
import { updateFire, updateFuse, updateLava, updateMetal } from "./rules/heat";
import { updateIce, updateSnow, updateSteam } from "./rules/weather";
import type { World } from "./world";

type Rule = (world: World, x: number, y: number, index: number) => unknown;

/** What each material does on its turn. The rest just sits there. */
const RULES: Partial<Record<Material, Rule>> = {
  [Material.SAND]: fallAsPowder,
  [Material.POWDER]: fallAsPowder,
  [Material.WATER]: flow,
  [Material.OIL]: flow,
  [Material.FIRE]: updateFire,
  [Material.LAVA]: updateLava,
  [Material.PLANT]: updatePlant,
  [Material.ACID]: updateAcid,
  [Material.SALT]: updateSalt,
  [Material.ICE]: updateIce,
  [Material.SMOKE]: updateSmoke,
  [Material.STEAM]: updateSteam,
  [Material.DIRT]: updateDirt,
  [Material.MUD]: updateMud,
  [Material.COAL]: updateCoal,
  [Material.METAL]: updateMetal,
  [Material.SNOW]: updateSnow,
  [Material.METHANE]: updateMethane,
  [Material.NITRO]: updateNitro,
  [Material.FUSE]: updateFuse,
  [Material.SEED]: updateSeed,
  [Material.SPROUT]: updateSprout,
  [Material.TAP]: updateTap,
  [Material.FISH]: updateFish,
  [Material.ANT]: updateAnt,
};

const RULE_LIST = MATERIALS.map((_, material) => RULES[material as Material]);

/** Gives every cell one turn, from the floor up. */
export function step(world: World) {
  world.frame++;
  const { width, height } = world;
  const isLeftToRight = world.frame % 2 === 0;
  for (let y = height - 1; y >= 0; y--) {
    for (let i = 0; i < width; i++) {
      // Always starting on the same side would make everything lean.
      const x = isLeftToRight ? i : width - 1 - i;
      const index = y * width + x;
      const rule = RULE_LIST[world.cells[index]];
      if (!rule || world.hasHadTurn(index)) continue;
      world.endTurn(index);
      rule(world, x, y, index);
    }
  }
  world.bolts = world.bolts.filter((bolt) => --bolt.framesLeft > 0);
}
