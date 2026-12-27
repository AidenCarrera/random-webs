import { IS_LIQUID, IS_OPEN, Material, MATERIALS } from "./materials";
import type { World } from "./world";

const DENSITY = MATERIALS.map(({ density }) => density ?? Infinity);

const pickSide = () => (Math.random() < 0.5 ? -1 : 1);

/** Falls and slides, sinking through liquids. False if it's settled. */
export function fallAsPowder(world: World, x: number, y: number) {
  if (y === world.height - 1) return false;
  const from = y * world.width + x;
  const side = pickSide();
  for (const column of [x, x + side, x - side]) {
    if (column < 0 || column >= world.width) continue;
    const to = (y + 1) * world.width + column;
    const target = world.cells[to];
    if (IS_OPEN[target]) world.move(from, to);
    else if (IS_LIQUID[target]) world.swap(from, to);
    else continue;
    return true;
  }
  return false;
}

/** Falls, sinks through lighter liquids, or runs off to a side. */
export function flow(world: World, x: number, y: number) {
  const { width, height, cells } = world;
  const from = y * width + x;
  const material = cells[from];
  const side = pickSide();

  if (y < height - 1) {
    for (const column of [x, x + side, x - side]) {
      if (column < 0 || column >= width) continue;
      const to = (y + 1) * width + column;
      const target = cells[to];
      if (IS_OPEN[target]) world.move(from, to);
      else if (IS_LIQUID[target] && DENSITY[material] > DENSITY[target]) {
        world.swap(from, to);
      } else continue;
      return true;
    }
  }

  const spread = MATERIALS[material].spread!;
  const getReach = (direction: number) => {
    let reach = 0;
    while (reach < spread) {
      const column = x + direction * (reach + 1);
      if (column < 0 || column >= width) break;
      if (!IS_OPEN[cells[y * width + column]]) break;
      reach++;
    }
    return reach;
  };
  const near = getReach(side);
  const far = near === spread ? 0 : getReach(-side);
  if (near === 0 && far === 0) return false;
  world.move(from, from + (near >= far ? side * near : -side * far));
  return true;
}

/** Drifts up, or sideways under a ceiling. */
export function rise(world: World, x: number, y: number) {
  const { width, cells } = world;
  const from = y * width + x;
  const side = pickSide();
  const targets = [
    [x, y - 1],
    [x + side, y - 1],
    [x - side, y - 1],
    [x + side, y],
    [x - side, y],
  ];
  for (const [column, row] of targets) {
    if (!world.isInside(column, row)) continue;
    const to = row * width + column;
    if (cells[to] !== Material.EMPTY) continue;
    world.move(from, to);
    return true;
  }
  return false;
}
