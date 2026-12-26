import { INK, type Lcd } from "./lcd";
import { LOW, type Care, type Pet } from "./pet";
import { BODY, DIRT, EYES, MINI_BODY, MINI_FACE, MOUTHS } from "./sprites";
import { ACCESSORIES, HATS, SKINS } from "./wardrobe";

/** Where the feet are in the picture. */
export const FEET = 27;
const MIDDLE = 16;

const BLINK_EVERY = 4.2;
const BLINK_SECONDS = 0.16;

export type Mood = Care | "scared";

type PetOptions = { scale?: number; mood?: Mood; time?: number };

function getFace(pet: Pet, mood?: Mood) {
  if (mood === "scared") return { eyes: "gone", mouth: "open" } as const;
  if (mood === "feed") return { eyes: "happy", mouth: "open" } as const;
  if (mood && mood !== "sleep")
    return { eyes: "happy", mouth: "smile" } as const;
  if (pet.status === "DEAD") return { eyes: "gone", mouth: "frown" } as const;
  if (pet.status === "SLEEPING")
    return { eyes: "closed", mouth: "smile" } as const;

  const { hunger, happiness, energy, cleanliness } = pet;
  const isUnhappy = Math.min(hunger, happiness, energy, cleanliness) < LOW;
  return { eyes: "open", mouth: isUnhappy ? "frown" : "smile" } as const;
}

const getInks = ({ skin }: Pet) => {
  const { dark, base, light } = SKINS[skin];
  return { D: dark, s: base, L: light };
};

/** Draws the pet with the middle of its feet at the given place. */
export function drawPet(
  lcd: Lcd,
  pet: Pet,
  x: number,
  y: number,
  { scale = 1, mood, time = 1 }: PetOptions = {},
) {
  const left = Math.round(x) - MIDDLE * scale;
  const top = Math.round(y) - FEET * scale;
  const { eyes, mouth } = getFace(pet, mood);
  const accessory = ACCESSORIES[pet.accessory];
  const isBehind = "isBehind" in accessory;
  const isBlinking = eyes === "open" && time % BLINK_EVERY < BLINK_SECONDS;

  if (isBehind) lcd.sprite(accessory, left, top, { scale });
  lcd.sprite(BODY, left, top, { scale, inks: getInks(pet) });
  if (pet.cleanliness < LOW) lcd.sprite(DIRT, left, top, { scale });
  lcd.sprite(EYES[isBlinking ? "closed" : eyes], left, top, { scale });
  lcd.sprite(MOUTHS[mouth], left, top, { scale });
  if (!isBehind) lcd.sprite(accessory, left, top, { scale });
  lcd.sprite(HATS[pet.hat], left, top, { scale });
}

/** The pet at 12 by 11 pixels, from its top left corner. */
export function drawMiniPet(lcd: Lcd, pet: Pet, x: number, y: number) {
  // An outline, or it gets lost in the dirt.
  for (const [dx, dy] of [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ])
    lcd.sprite(MINI_BODY, x + dx, y + dy, { color: INK });
  lcd.sprite(MINI_BODY, x, y, { inks: getInks(pet) });
  lcd.sprite(MINI_FACE, x + 2, y + 3);
}
