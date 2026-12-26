import {
  ACCESSORIES,
  getUnlocked,
  HATS,
  LEVEL_REWARDS,
  SKINS,
  type AccessoryName,
  type HatName,
  type SkinName,
} from "./wardrobe";

/** Milliseconds between two steps of getting hungry, tired, and so on. */
export const CARE_PACES = { COZY: 10_000, NORMAL: 7500, ACTIVE: 5000 };

export const BACKGROUNDS = {
  BLUE: "#172a33",
  FOREST: "#20342b",
  BURGUNDY: "#3a2229",
  CHARCOAL: "#242a2c",
  PLUM: "#35283a",
};

export const SHELLS = {
  GRAY: "#bfc1bb",
  MINT: "#a9cdb8",
  BERRY: "#dba5b2",
  GRAPE: "#b8acd8",
  LEMON: "#e3d08a",
};

export type Need = "hunger" | "happiness" | "energy" | "cleanliness";

/** Below this, a pet looks unhappy. */
export const LOW = 25;

/** Also the format of saved games, so new fields need a fallback. */
export type Pet = Record<Need, number> & {
  petName: string;
  level: number;
  exp: number;
  status: "IDLE" | "SLEEPING" | "DEAD";
  skin: SkinName;
  hat: HatName;
  accessory: AccessoryName;
  /** The best score of every game. */
  bestCatch: number;
  bestTower: number;
  bestDigger: number;
  bestPinball: number;
  // The console's own settings, which have always been saved with the pet.
  volume: number;
  carePace: keyof typeof CARE_PACES;
  backgroundColor: keyof typeof BACKGROUNDS;
  shell: keyof typeof SHELLS;
};

export const NEW_PET: Pet = {
  petName: "CYBER-KITY",
  hunger: 70,
  happiness: 80,
  energy: 90,
  cleanliness: 85,
  level: 1,
  exp: 0,
  status: "IDLE",
  skin: "cyber-cyan",
  hat: "NONE",
  accessory: "NONE",
  bestCatch: 0,
  bestTower: 0,
  bestDigger: 0,
  bestPinball: 0,
  volume: 3,
  carePace: "NORMAL",
  backgroundColor: "BLUE",
  shell: "GRAY",
};

export const MAX_VOLUME = 5;
export const NAME_LENGTH = 10;

/** Keeps the letters that the screen has. */
export const cleanName = (name: string) =>
  name
    .normalize("NFD")
    .toUpperCase()
    .replace(/[^A-Z0-9 .!?+&'-]/g, "")
    .slice(0, NAME_LENGTH);

/** Experience it takes to reach the next level. */
export const getGoal = (level: number) => level * 100;

/** Reads a saved game, which may be old, edited by hand, or broken. */
export function restorePet(saved: unknown): Pet | null {
  const data = saved as Record<string, unknown> | null;
  if (data?.version !== 1) return null;

  const readNumber = (key: keyof Pet, min: number, max: number) => {
    const value = data[key];
    return typeof value === "number" && Number.isFinite(value)
      ? Math.min(max, Math.max(min, value))
      : (NEW_PET[key] as number);
  };
  const readChoice = <Key extends keyof Pet>(key: Key, choices: string[]) =>
    (choices.includes(data[key] as string)
      ? data[key]
      : NEW_PET[key]) as Pet[Key];

  const level = Math.floor(readNumber("level", 1, 999));
  return {
    petName: cleanName(String(data.petName ?? "")).trim() || NEW_PET.petName,
    hunger: readNumber("hunger", 0, 100),
    happiness: readNumber("happiness", 0, 100),
    energy: readNumber("energy", 0, 100),
    cleanliness: readNumber("cleanliness", 0, 100),
    level,
    exp: readNumber("exp", 0, getGoal(level)),
    status: readChoice("status", ["IDLE", "SLEEPING", "DEAD"]),
    skin: readChoice("skin", getUnlocked(SKINS, level)),
    hat: readChoice("hat", getUnlocked(HATS, level)),
    accessory: readChoice("accessory", getUnlocked(ACCESSORIES, level)),
    bestCatch: readNumber("bestCatch", 0, 9999),
    bestTower: readNumber("bestTower", 0, 9999),
    bestDigger: readNumber("bestDigger", 0, 99_999),
    bestPinball: readNumber("bestPinball", 0, 999_999),
    // Sound used to be either on or off.
    volume:
      data.isMuted === true
        ? 0
        : Math.round(readNumber("volume", 0, MAX_VOLUME)),
    carePace: readChoice("carePace", Object.keys(CARE_PACES)),
    backgroundColor: readChoice("backgroundColor", Object.keys(BACKGROUNDS)),
    shell: readChoice("shell", Object.keys(SHELLS)),
  };
}

/** Changes needs by the given amounts, within 0 and 100. */
function adjust(pet: Pet, changes: Partial<Record<Need, number>>): Pet {
  const next = { ...pet };
  for (const [need, change] of Object.entries(changes)) {
    next[need as Need] = Math.min(100, Math.max(0, pet[need as Need] + change));
  }
  return next;
}

export function gainExp(pet: Pet, amount: number): Pet {
  const exp = pet.exp + amount;
  const needed = getGoal(pet.level);
  if (exp < needed) return { ...pet, exp };

  const rested = adjust(pet, {
    hunger: 15,
    happiness: 15,
    energy: 15,
    cleanliness: 15,
  });
  return gainExp({ ...rested, level: pet.level + 1, exp: 0 }, exp - needed);
}

export const describeLevel = ({ level }: Pet) =>
  `LEVEL ${level}! ${LEVEL_REWARDS[level] ?? "NEEDS BOOSTED"}`;

/** For every step of time that a tired pet sleeps. */
const SLEEP_EXP = 2;

/** One step of time. */
export function passTime(pet: Pet): Pet {
  if (pet.status === "DEAD") return pet;
  if (pet.status === "SLEEPING") {
    const rested = adjust(pet, { energy: 6, hunger: -1 });
    return pet.energy < 100 ? gainExp(rested, SLEEP_EXP) : rested;
  }

  const next = adjust(pet, {
    hunger: -3,
    happiness: pet.hunger <= 3 ? -7 : -2,
    energy: -1.5,
    cleanliness: -2,
  });
  const isGone = next.hunger + next.happiness + next.energy === 0;
  return isGone ? { ...next, status: "DEAD" } : next;
}

const CARE = {
  feed: { need: "hunger", full: 95, refusal: "NOT HUNGRY", exp: 15 },
  cuddle: { need: "happiness", full: 95, refusal: "FEELS LOVED", exp: 10 },
  clean: { need: "cleanliness", full: 98, refusal: "ALREADY CLEAN", exp: 10 },
} as const;

const EFFECTS = {
  feed: { hunger: 25, cleanliness: -10 },
  cuddle: { happiness: 15 },
  clean: { cleanliness: 100, happiness: 5 },
};

export type Care = keyof typeof CARE | "sleep";

/**
 * Good care earns experience, and more of it when it was badly needed. A pet
 * that doesn't need it comes back unchanged.
 */
export function careFor(pet: Pet, care: Care): { pet: Pet; message: string } {
  if (care === "sleep") {
    return pet.energy < 98
      ? { pet: { ...pet, status: "SLEEPING" }, message: "GOOD NIGHT" }
      : { pet, message: "NOT TIRED" };
  }
  const { need, full, refusal, exp } = CARE[care];
  if (pet[need] >= full) return { pet, message: refusal };

  const earned = exp + Math.min(15, Math.floor((100 - pet[need]) / 20) * 3);
  return {
    pet: gainExp(adjust(pet, EFFECTS[care]), earned),
    message: `+${earned} XP`,
  };
}

/** A new pet, with the name, the records, and the settings of the last one. */
export function startOver(pet: Pet): Pet {
  const { hunger, happiness, energy, cleanliness } = NEW_PET;
  const { level, exp, status, skin, hat, accessory } = NEW_PET;
  const needs = { hunger, happiness, energy, cleanliness };
  return { ...pet, ...needs, level, exp, status, skin, hat, accessory };
}

/** What a finished game of catch is worth. */
export function rewardCatch(pet: Pet, score: number) {
  const earned = score * 2;
  const played = adjust(pet, { happiness: score * 3, energy: -10 });
  return {
    pet: {
      ...gainExp(played, earned),
      bestCatch: Math.max(pet.bestCatch, score),
    },
    message:
      score > pet.bestCatch
        ? `NEW BEST: ${score}! +${earned} XP`
        : `CAUGHT ${score}! +${earned} XP`,
  };
}
