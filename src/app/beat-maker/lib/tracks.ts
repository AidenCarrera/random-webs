import type { Track } from "./beat.ts";
import { TRACK_COLORS } from "./colors.ts";
import type { Category, Sound } from "./sounds.ts";

/** Levels that sit well together, for sounds that are all equally loud. */
const LEVELS: Record<Category, number> = {
  kick: 0.65,
  snare: 0.62,
  clap: 0.55,
  hat: 0.45,
  cymbal: 0.3,
  perc: 0.36,
  bass: 0.5,
  keys: 0.38,
  fx: 0.4,
};

const HAT_GROUP = 1;

/** A track with settings that suit its sound. */
export function createTrack(
  sound: Sound,
  id: string,
  color: string,
  changes: Partial<Track> = {},
): Track {
  const { category } = sound;
  const isBass = category === "bass";
  const isKeys = category === "keys";
  return {
    id,
    name: sound.name,
    color,
    sound: sound.id,
    tune: 0,
    start: 0,
    end: 1,
    attack: 0,
    hold: 1,
    isReversed: false,
    isGated: isBass || isKeys || sound.isLoop === true,
    isMono: !isKeys && category !== "perc",
    glide: isBass ? 0.07 : 0,
    choke: category === "hat" ? HAT_GROUP : 0,
    chops: [],
    drive: 0,
    tone: 0,
    level: LEVELS[category],
    pan: 0,
    echo: 0,
    reverb: isKeys ? 0.15 : 0,
    pump: 0,
    isMuted: false,
    isSoloed: false,
    ...changes,
  };
}

/** The first color that nobody has yet. */
export function getNextColor(tracks: Track[]) {
  const used = new Set(tracks.map(({ color }) => color));
  return (
    TRACK_COLORS.find((color) => !used.has(color)) ??
    TRACK_COLORS[tracks.length % TRACK_COLORS.length]
  );
}
