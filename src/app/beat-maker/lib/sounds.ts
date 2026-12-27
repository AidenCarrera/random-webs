import { BUILT_IN_SOUNDS } from "./built-in-sounds.ts";

export const CATEGORIES = {
  kick: "Kicks",
  snare: "Snares",
  clap: "Claps",
  hat: "Hats",
  cymbal: "Cymbals",
  perc: "Percussion",
  bass: "Bass",
  keys: "Keys",
  fx: "Effects",
} as const;

export type Category = keyof typeof CATEGORIES;

export type Sound = {
  id: string;
  name: string;
  category: Category;
  /** The MIDI note it plays. Only for sounds with a clear pitch. */
  note?: number;
  /** Goes around without a seam, for as long as the note lasts. */
  isLoop?: boolean;
  isYours?: boolean;
};

/** What a dragged sound is called on its way from the browser to a track. */
export const SOUND_TYPE = "application/x-beat-sound";

export const isPitched = ({ category }: Sound) =>
  category === "bass" || category === "keys";

export const BUILT_IN: Sound[] = BUILT_IN_SOUNDS.map((sound) => ({
  ...sound,
  category: sound.id.split("-")[0] as Category,
}));
const byId = new Map(BUILT_IN.map((sound) => [sound.id, sound]));

/** Finds a built-in sound. */
export const getSound = (id: string) => byId.get(id);

export const getSoundUrl = (id: string) => `/beat-maker/${id}.flac`;
