import { Material } from "./materials";
import type { World } from "./world";

/** Draws with fractions of the world, so scenes fit any screen. */
function createBrush(world: World) {
  const { width, height } = world;
  const set = (x: number, y: number, material: Material, life = 0) => {
    if (world.isInside(x, y)) world.set(y * width + x, material, life);
  };
  return {
    /** From one corner to the other, filling only some of it. */
    box(
      [left, top]: [number, number],
      [right, bottom]: [number, number],
      material: Material,
      share = 1,
    ) {
      for (let y = Math.round(top * height); y < bottom * height; y++) {
        for (let x = Math.round(left * width); x < right * width; x++) {
          const life = material === Material.FISH ? Number(x % 2) : 0;
          if (Math.random() < share) set(x, y, material, life);
        }
      }
    },
    /** Between a left and a right edge that may change with the height. */
    rows(
      top: number,
      bottom: number,
      getEdges: (progress: number) => [number, number],
      material: Material,
    ) {
      const start = Math.round(top * height);
      const end = Math.round(bottom * height);
      for (let y = start; y < end; y++) {
        const [left, right] = getEdges((y - start) / (end - start));
        for (let x = Math.round(left * width); x < right * width; x++) {
          set(x, y, material);
        }
      }
    },
    tap(x: number, y: number, material: Material) {
      const centerX = Math.round(x * width);
      const centerY = Math.round(y * height);
      world.forEachWithin(centerX, centerY, 1, (index) =>
        world.set(index, Material.TAP, material),
      );
    },
  };
}

type Brush = ReturnType<typeof createBrush>;

type Scene = { name: string; draw: (brush: Brush) => void };

export const SCENES: Scene[] = [
  {
    name: "Beach",
    draw({ box, rows }) {
      box([0, 0.9], [1, 1], Material.STONE);
      box([0.08, 0.62], [0.09, 0.9], Material.WOOD);
      box([0.42, 0.62], [0.43, 0.9], Material.WOOD);
      box([0.09, 0.69], [0.42, 0.9], Material.WATER);
      box([0.12, 0.76], [0.4, 0.88], Material.FISH, 0.012);
      rows(
        0.68,
        0.9,
        (progress) => [0.73 - progress * 0.18, 0.73 + progress * 0.18],
        Material.SAND,
      );
    },
  },
  {
    name: "Volcano",
    draw({ box, rows, tap }) {
      box([0, 0.9], [1, 1], Material.STONE);
      rows(
        0.42,
        0.9,
        (progress) => [0.45 - progress * 0.27, 0.55 + progress * 0.27],
        Material.STONE,
      );
      rows(
        0.42,
        0.8,
        (progress) => [0.47 - progress * 0.03, 0.53 + progress * 0.03],
        Material.LAVA,
      );
      tap(0.5, 0.36, Material.LAVA);
      box([0, 0.82], [0.2, 0.9], Material.WATER);
      box([0.82, 0.84], [1, 0.9], Material.DIRT);
      box([0.84, 0.81], [0.99, 0.84], Material.SEED, 0.06);
    },
  },
  {
    name: "Aquarium",
    draw({ box, rows }) {
      box([0.12, 0.25], [0.88, 0.95], Material.GLASS);
      box([0.14, 0.2], [0.86, 0.91], Material.EMPTY);
      box([0.14, 0.32], [0.86, 0.91], Material.WATER);
      rows(
        0.84,
        0.91,
        (progress) => [0.14, 0.5 + progress * 0.36],
        Material.SAND,
      );
      for (const x of [0.22, 0.31, 0.45, 0.6, 0.72]) {
        box([x, 0.62 + (x % 0.1)], [x + 0.008, 0.88], Material.PLANT);
      }
      box([0.16, 0.4], [0.84, 0.8], Material.FISH, 0.006);
    },
  },
  {
    name: "Ant farm",
    draw({ box, tap }) {
      box([0.1, 0.2], [0.9, 0.96], Material.GLASS);
      box([0.115, 0.15], [0.885, 0.93], Material.EMPTY);
      box([0.115, 0.42], [0.885, 0.93], Material.DIRT);
      box([0.115, 0.4], [0.885, 0.41], Material.PLANT, 0.5);
      box([0.2, 0.37], [0.8, 0.39], Material.ANT, 0.14);
      tap(0.5, 0.06, Material.SEED);
    },
  },
  {
    name: "Demolition",
    draw({ box }) {
      box([0, 0.92], [1, 1], Material.STONE);
      for (const [left, top] of [
        [0.14, 0.4],
        [0.42, 0.22],
        [0.7, 0.5],
      ]) {
        const right = left + 0.17;
        box([left, top], [right, 0.92], Material.WOOD);
        for (let floor = top + 0.03; floor < 0.86; floor += 0.1) {
          box(
            [left + 0.012, floor],
            [right - 0.012, floor + 0.075],
            Material.EMPTY,
          );
        }
        box([left + 0.06, 0.86], [left + 0.11, 0.92], Material.TNT);
        box([left + 0.04, top - 0.03], [left + 0.13, top], Material.SAND);
      }
      box([0.04, 0.91], [0.8, 0.92], Material.FUSE);
    },
  },
  {
    name: "Hourglass",
    draw({ box, rows }) {
      const getWalls = (progress: number): [number, number] => {
        const half = 0.012 + Math.abs(progress - 0.5) ** 0.8 * 0.42;
        return [0.5 - half, 0.5 + half];
      };
      rows(
        0.05,
        0.95,
        (progress) => {
          const [left, right] = getWalls(progress);
          return [left - 0.012, right + 0.012];
        },
        Material.GLASS,
      );
      rows(0.08, 0.92, (p) => getWalls(0.033 + p * 0.934), Material.EMPTY);
      rows(0.2, 0.48, (p) => getWalls(0.167 + p * 0.31), Material.SAND);
      box([0.2, 0.02], [0.8, 0.05], Material.WOOD);
      box([0.2, 0.95], [0.8, 0.98], Material.WOOD);
    },
  },
];

export function drawScene(world: World, { draw }: Scene) {
  world.clear();
  draw(createBrush(world));
}
