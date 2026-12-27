import { IS_EXPLOSIVE, IS_OPEN, Material, MATERIALS } from "./materials";
import { ignite } from "./reactions";
import { METAL_HEAT } from "./rules/heat";
import { randomInt, type World } from "./world";

export type Point = { x: number; y: number };

const getStartingLife = (material: Material) => {
  if (material === Material.FIRE) return 40 + randomInt(65);
  if (material === Material.SMOKE || material === Material.STEAM) {
    return 80 + randomInt(90);
  }
  const { kind } = MATERIALS[material];
  // Which way it faces.
  return kind === "creature" ? randomInt(2) : 0;
};

/** Visits every point on a line, one cell at a time. */
function trace(from: Point, to: Point, visit: (x: number, y: number) => void) {
  const steps = Math.max(1, Math.abs(to.x - from.x), Math.abs(to.y - from.y));
  for (let step = 0; step <= steps; step++) {
    const progress = step / steps;
    visit(
      Math.round(from.x + (to.x - from.x) * progress),
      Math.round(from.y + (to.y - from.y) * progress),
    );
  }
}

export function paint(
  world: World,
  from: Point,
  to: Point,
  radius: number,
  material: Material,
) {
  const isCreature = MATERIALS[material].kind === "creature";
  trace(from, to, (x, y) =>
    world.forEachWithin(x, y, radius, (index) => {
      // Uneven edges look poured, and creatures need some room.
      if (material !== Material.EMPTY && Math.random() < 0.08) return;
      if (isCreature && Math.random() > 0.04) return;
      const isTaken = !IS_OPEN[world.cells[index]];
      const isInWater = world.cells[index] === Material.WATER;
      if (material === Material.FIRE && isTaken) return;
      if (isCreature && isTaken && !isInWater) return;
      world.set(index, material, getStartingLife(material));
    }),
  );
}

/** Puts up a tap that never stops pouring. */
export function placeTap(world: World, { x, y }: Point, material: Material) {
  world.forEachWithin(x, y, 1, (index) =>
    world.set(index, Material.TAP, material),
  );
}

/** Pushes everything loose along with the stroke. */
export function blow(world: World, from: Point, to: Point, radius: number) {
  const distance = Math.hypot(to.x - from.x, to.y - from.y);
  if (distance < 1) return;
  const dx = (to.x - from.x) / distance;
  const dy = (to.y - from.y) / distance;
  const strength = Math.min(14, 3 + distance);

  const loose: number[] = [];
  world.forEachWithin(to.x, to.y, radius, (index) => {
    const material = world.cells[index];
    const isLoose =
      material !== Material.EMPTY && MATERIALS[material].kind !== "solid";
    if (isLoose) loose.push(index);
  });
  // The ones in front go first, to get out of the way.
  const getPlace = (index: number) =>
    (index % world.width) * dx + Math.floor(index / world.width) * dy;
  loose.sort((a, b) => getPlace(b) - getPlace(a));

  for (const start of loose) {
    const startX = start % world.width;
    const startY = Math.floor(start / world.width);
    const reach = strength * (0.4 + Math.random() * 0.6);
    let end = start;
    for (let step = 1; step <= reach; step++) {
      const x = Math.round(startX + dx * step);
      const y = Math.round(startY + dy * step - step * 0.15);
      if (world.at(x, y) !== Material.EMPTY || !world.isInside(x, y)) break;
      end = y * world.width + x;
    }
    if (end !== start) world.move(start, end);
  }
}

/** Lightning from the sky, down to the first thing in its way. */
export function strike(world: World, column: number) {
  const { width, height, cells } = world;
  const targetX = Math.min(width - 1, Math.max(0, column));
  const isClear = (index: number) =>
    IS_OPEN[cells[index]] && !IS_EXPLOSIVE[cells[index]];
  const bolt: number[] = [];
  let x = targetX;
  let y = 0;
  while (y < height && isClear(y * width + x)) {
    bolt.push(y * width + x);
    const drift = targetX - x;
    const isStraying = Math.abs(drift) > 5;
    const side = isStraying ? Math.sign(drift) : randomInt(3) - 1;
    const next = Math.min(width - 1, Math.max(0, x + side));
    if (isClear(y * width + next)) x = next;
    // Mostly down, with a jag now and then.
    if (Math.random() < 0.7 || side === 0) y++;
  }
  world.bolts.push({ cells: bolt, framesLeft: 14 });

  world.forEachWithin(x, Math.min(height - 1, y), 3, (index) => {
    const material = cells[index] as Material;
    if (material === Material.SAND) {
      world.set(index, Material.GLASS);
      world.onDiscover?.("fulgurite");
    } else if (material === Material.WATER) {
      if (Math.random() < 0.4) world.set(index, Material.STEAM, 120);
    } else if (material === Material.METAL) {
      electrify(world, index);
    } else if (material === Material.EMPTY) {
      if (Math.random() < 0.3) world.set(index, Material.FIRE, 12);
    } else {
      ignite(world, index);
    }
  });
}

/** Heats up a whole piece of metal at once. */
function electrify(world: World, start: number) {
  const found = [start];
  const seen = new Set(found);
  for (const index of found) {
    world.life[index] = METAL_HEAT;
    const x = index % world.width;
    const y = Math.floor(index / world.width);
    world.forEachNeighbor(x, y, (neighbor) => {
      const isNew = world.cells[neighbor] === Material.METAL;
      if (!isNew || seen.has(neighbor)) return;
      seen.add(neighbor);
      found.push(neighbor);
    });
  }
}
