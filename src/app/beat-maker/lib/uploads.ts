import { createId } from "./edits.ts";
import type { Category } from "./sounds.ts";
import { save, type StoredSound } from "./store.ts";
import { encodeWav } from "./wav.ts";

const MAX_BYTES = 60 * 1024 * 1024;
const MAX_SECONDS = 6 * 60;
const MAX_NAME_LENGTH = 40;

/** Some systems give no type at all for less common formats. */
const AUDIO_NAME = /\.(wav|mp3|ogg|oga|opus|flac|m4a|aac|aif|aiff|webm)$/i;

/** Words that sample packs put in their file names. */
const HINTS: [RegExp, Category][] = [
  [/kick|\bbd\b/i, "kick"],
  [/snare|\bsd\b|rim/i, "snare"],
  [/clap|snap/i, "clap"],
  [/(^|[^a-z])hat|(hi|open|closed).?hat|\b(hh|oh|ch)\b/i, "hat"],
  [/crash|ride|cymbal/i, "cymbal"],
  [/808|bass|\bsub\b/i, "bass"],
  [/key|piano|synth|pad|lead|bell|pluck|chord|guitar|string/i, "keys"],
  [/fx|riser|sweep|impact|noise|vinyl/i, "fx"],
];

const isAudio = ({ name, type }: File) =>
  type.startsWith("audio/") || AUDIO_NAME.test(name);

export function guessCategory(name: string): Category {
  return HINTS.find(([pattern]) => pattern.test(name))?.[1] ?? "perc";
}

/**
 * Checks that the browser can play a file, and keeps it. Throws a message for
 * the visitor when it can't.
 */
export async function importSound(
  file: File,
  decode: (data: ArrayBuffer) => Promise<AudioBuffer>,
): Promise<StoredSound> {
  if (!isAudio(file)) throw new Error(`${file.name} isn't a sound.`);
  if (file.size > MAX_BYTES) {
    throw new Error(`${file.name} is too big. The limit is 60 MB.`);
  }
  // The file can change or disappear later, so this keeps a copy.
  const data = await file.arrayBuffer();
  const copy = new Blob([data], { type: file.type });
  const { duration } = await decode(data).catch(() => {
    throw new Error(`This browser can't play ${file.name}.`);
  });
  if (duration > MAX_SECONDS) {
    throw new Error(`${file.name} is too long. The limit is six minutes.`);
  }

  const name = file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ");
  const sound: StoredSound = {
    id: `yours-${createId()}`,
    name: name.trim().slice(0, MAX_NAME_LENGTH) || "Untitled",
    category: guessCategory(name),
    isYours: true,
    file: copy,
    addedAt: Date.now(),
  };
  await save("sounds", sound).catch(() => {
    throw new Error("Your browser has no space left for more sounds.");
  });
  // Asks not to be cleaned up when the disk gets full.
  void navigator.storage?.persist?.();
  return sound;
}

const QUIET = 0.03;

/** Turns a recording into a sound that starts right where the noise does. */
export async function trimRecording(
  recording: Blob,
  decode: (data: ArrayBuffer) => Promise<AudioBuffer>,
) {
  const buffer = await decode(await recording.arrayBuffer());
  const left = buffer.getChannelData(0);
  const right = buffer.getChannelData(buffer.numberOfChannels - 1);
  const peak = left.reduce(
    (loudest, value) => Math.max(loudest, Math.abs(value)),
    0,
  );
  const isLoud = (value: number) => Math.abs(value) > peak * QUIET;
  const start = Math.max(0, left.findIndex(isLoud));
  const end = left.findLastIndex(isLoud) + 1;
  // Microphones are quiet next to finished sounds.
  const boost = (data: Float32Array) =>
    data.slice(start, end).map((value) => (value / peak) * 0.9);
  if (peak === 0) throw new Error("That recording was silent.");
  const wav = encodeWav(boost(left), boost(right), buffer.sampleRate);
  return new File([wav], "Recording.wav", { type: "audio/wav" });
}
