import { Material, MATERIALS } from "./materials";

/** What the pointer does: pour a material, or one of these. */
export type Tool = Material | "wind" | "lightning";

export type ShelfItem = {
  tool: Tool;
  name: string;
  /** Selects it from the keyboard. */
  shortcut: string;
  description: string;
};

const pour = (
  material: Material,
  shortcut: string,
  description: string,
): ShelfItem => ({
  tool: material,
  name: MATERIALS[material].name,
  shortcut,
  description,
});

export const SHELF: ShelfItem[][] = [
  [
    pour(Material.SAND, "1", "Piles up, slides, and sinks through liquids."),
    pour(Material.DIRT, "D", "Soaks up water. Seeds and ants love it."),
    pour(Material.SALT, "0", "Dissolves in water."),
    pour(Material.SNOW, "N", "Freezes water, and melts near heat."),
    pour(Material.COAL, "C", "Slow to catch fire, and slow to burn out."),
  ],
  [
    pour(Material.WATER, "2", "Puts out fires, cools lava, and feeds plants."),
    pour(Material.OIL, "9", "Floats on water and burns fast."),
    pour(Material.MUD, "M", "Thick and heavy. Seeds sprout in no time."),
    pour(Material.ACID, "6", "Eats through nearly everything but glass."),
    pour(Material.LAVA, "4", "Sets fires, and turns sand into glass."),
  ],
  [
    pour(Material.STONE, "7", "Stays put, even in a small blast."),
    pour(Material.WOOD, "8", "Good for building, and for burning down."),
    pour(Material.METAL, "H", "Shrugs off blasts, and carries heat along."),
    pour(Material.GLASS, "V", "Holds acid without a scratch."),
    pour(Material.ICE, "I", "Slowly freezes the water around it."),
  ],
  [
    pour(Material.SEED, "B", "Grows into flowers on dirt, mud, or water."),
    pour(Material.PLANT, "5", "Spreads wherever there is water."),
    pour(Material.FISH, "K", "Needs water. Give it plants or seeds to eat."),
    pour(Material.ANT, "J", "Climbs, digs through dirt, and eats plants."),
  ],
  [
    pour(Material.FIRE, "3", "Rises, spreads, and burns out."),
    pour(Material.POWDER, "G", "One spark makes a small pop."),
    pour(Material.FUSE, "F", "Carries a spark to wherever it leads."),
    pour(Material.TNT, "T", "A solid charge with a proper blast."),
    pour(Material.NITRO, "R", "A liquid that blows up when it gets warm."),
    pour(Material.C4, "X", "Leaves nothing standing."),
  ],
  [
    pour(Material.STEAM, "S", "Rises, then drips back down as water."),
    pour(Material.METHANE, "A", "Collects under ceilings. Keep fire away."),
    {
      tool: "wind",
      name: "Wind",
      shortcut: "W",
      description: "Sweep to blow away anything loose.",
    },
    {
      tool: "lightning",
      name: "Lightning",
      shortcut: "L",
      description: "Strikes whatever is below the pointer.",
    },
    {
      tool: Material.EMPTY,
      name: "Eraser",
      shortcut: "E",
      description: "Clears things away.",
    },
  ],
];

export const SHELF_ITEMS = SHELF.flat();
