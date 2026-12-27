import { IS_HOT, IS_OPEN, Material } from "../materials";
import { fallAsPowder, flow, rise } from "../movement";
import { ignite } from "../reactions";
import { randomInt, type World } from "../world";

const isNearHeat = (world: World, x: number, y: number) =>
  world.findIn(x, y, IS_HOT) !== -1;

export function updateDirt(world: World, x: number, y: number, index: number) {
  const water = world.find(x, y, Material.WATER);
  if (water !== -1 && Math.random() < 0.075) {
    world.set(index, Material.MUD);
    if (Math.random() < 0.28) world.set(water, Material.EMPTY);
    world.onDiscover?.("mud");
    return;
  }
  fallAsPowder(world, x, y);
}

export function updateMud(world: World, x: number, y: number, index: number) {
  if (isNearHeat(world, x, y)) {
    if (Math.random() < 0.08) world.set(index, Material.DIRT);
  } else if (world.frame % 4 === 0) {
    flow(world, x, y);
  }
}

export function updateSalt(world: World, x: number, y: number, index: number) {
  const isWet = world.find(x, y, Material.WATER) !== -1;
  if (isWet && Math.random() < 0.12) world.set(index, Material.EMPTY);
  else fallAsPowder(world, x, y);
}

export function updateCoal(world: World, x: number, y: number, index: number) {
  if (isNearHeat(world, x, y) && Math.random() < 0.1) ignite(world, index);
  else fallAsPowder(world, x, y);
}

export function updateNitro(world: World, x: number, y: number, index: number) {
  if (isNearHeat(world, x, y)) ignite(world, index);
  else flow(world, x, y);
}

const HARMLESS_TO_ACID: number[] = [
  Material.EMPTY,
  Material.ACID,
  Material.GLASS,
  Material.FIRE,
  Material.SMOKE,
  Material.STEAM,
  Material.TAP,
];

export function updateAcid(world: World, x: number, y: number, index: number) {
  const targetX = x + randomInt(3) - 1;
  const targetY = y + randomInt(3) - 1;
  const material = world.at(targetX, targetY);
  const isTough = material === Material.STONE && Math.random() > 0.08;
  if (
    !HARMLESS_TO_ACID.includes(material) &&
    !isTough &&
    Math.random() < 0.13
  ) {
    world.set(targetY * world.width + targetX, Material.EMPTY);
    if (material === Material.METAL) world.onDiscover?.("corrosion");
    if (Math.random() < 0.16) {
      world.set(index, Material.SMOKE, 35 + randomInt(40));
      return;
    }
  }
  flow(world, x, y);
}

/** Pours whatever it was set up with, for as long as there is room. */
export function updateTap(world: World, x: number, y: number, index: number) {
  if (Math.random() > 0.3) return;
  const material = world.life[index] as Material;
  // Gases come out of the top.
  const row = IS_OPEN[material] ? y - 1 : y + 1;
  if (!world.isInside(x, row) || world.at(x, row) !== Material.EMPTY) return;
  world.set(row * world.width + x, material);
}

const SMOKE_FRAMES = 80;

export function updateSmoke(world: World, x: number, y: number, index: number) {
  const { life } = world;
  if (life[index] === 0) life[index] = SMOKE_FRAMES + randomInt(100);
  life[index]--;
  if (life[index] === 0) world.set(index, Material.EMPTY);
  else rise(world, x, y);
}

export function updateMethane(
  world: World,
  x: number,
  y: number,
  index: number,
) {
  if (isNearHeat(world, x, y)) ignite(world, index);
  else rise(world, x, y);
}
