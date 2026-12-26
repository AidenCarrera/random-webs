import { Material } from "./materials";

/** Reactions to find, with what goes in and what comes out. */
export const DISCOVERIES = {
  steam: {
    title: "Kettle",
    hint: "Fire and water don't get along.",
    recipe: [Material.WATER, Material.FIRE, Material.STEAM],
  },
  mud: {
    title: "Mud pie",
    hint: "Dirt soaks up more than you think.",
    recipe: [Material.DIRT, Material.WATER, Material.MUD],
  },
  stone: {
    title: "New land",
    hint: "Cool lava down in a hurry.",
    recipe: [Material.LAVA, Material.WATER, Material.STONE],
  },
  glass: {
    title: "Glassblower",
    hint: "Beaches and volcanoes.",
    recipe: [Material.SAND, Material.LAVA, Material.GLASS],
  },
  ice: {
    title: "Cold snap",
    hint: "Winter spreads through a pond.",
    recipe: [Material.WATER, Material.SNOW, Material.ICE],
  },
  snow: {
    title: "Let it snow",
    hint: "Send something warm and wet past something frozen.",
    recipe: [Material.STEAM, Material.ICE, Material.SNOW],
  },
  bloom: {
    title: "Green thumb",
    hint: "Bury it, and wait.",
    recipe: [Material.SEED, Material.DIRT, Material.FLOWER],
  },
  acidRain: {
    title: "Bad weather",
    hint: "Steam rising into the wrong kind of gas.",
    recipe: [Material.STEAM, Material.METHANE, Material.ACID],
  },
  corrosion: {
    title: "Eats metal",
    hint: "Only glass can hold it.",
    recipe: [Material.METAL, Material.ACID, Material.EMPTY],
  },
  conduction: {
    title: "Hot handle",
    hint: "Set something off from the other end of a metal bar.",
    recipe: [Material.METAL, Material.LAVA, Material.FIRE],
  },
  chain: {
    title: "Domino effect",
    hint: "One charge is never enough.",
    recipe: [Material.FUSE, Material.TNT, Material.FIRE],
  },
  fulgurite: {
    title: "Fossil lightning",
    hint: "Strike the desert.",
    recipe: [Material.SAND, Material.EMPTY, Material.GLASS],
  },
  spawn: {
    title: "Fish food",
    hint: "Fish that eat well don't stay alone.",
    recipe: [Material.FISH, Material.SEED, Material.FISH],
  },
  tunnel: {
    title: "Ant farm",
    hint: "Give ants something to dig in.",
    recipe: [Material.ANT, Material.DIRT, Material.EMPTY],
  },
} satisfies Record<string, { title: string; hint: string; recipe: Material[] }>;

export type DiscoveryId = keyof typeof DISCOVERIES;

export const DISCOVERY_IDS = Object.keys(DISCOVERIES) as DiscoveryId[];
