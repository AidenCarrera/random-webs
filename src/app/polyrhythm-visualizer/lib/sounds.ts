const ATTACK = 0.004;
const BEND_SECONDS = 0.05;
// Exponential ramps can't reach zero.
const SILENCE = 0.0001;

type Tone = {
  wave: OscillatorType;
  /** A multiple of the rhythm's own note. */
  pitch: number;
  volume: number;
  seconds: number;
  /** How much higher it starts, like a drum skin right after a hit. */
  bend?: number;
};

type Sound = { beat: Tone[]; downbeat: Tone[] };

export const SOUNDS = {
  Click: {
    beat: [{ wave: "sine", pitch: 1, volume: 0.26, seconds: 0.035 }],
    downbeat: [{ wave: "triangle", pitch: 0.72, volume: 0.5, seconds: 0.055 }],
  },
  // Wooden bars are carved to ring two octaves above their note as well.
  Marimba: {
    beat: [
      { wave: "sine", pitch: 0.5, volume: 0.22, seconds: 0.5 },
      { wave: "sine", pitch: 2, volume: 0.05, seconds: 0.12 },
    ],
    downbeat: [
      { wave: "sine", pitch: 0.25, volume: 0.4, seconds: 0.7 },
      { wave: "sine", pitch: 1, volume: 0.1, seconds: 0.16 },
    ],
  },
  Drum: {
    beat: [
      { wave: "sine", pitch: 0.36, volume: 0.4, seconds: 0.2, bend: 1.5 },
      { wave: "triangle", pitch: 1.2, volume: 0.09, seconds: 0.03 },
    ],
    downbeat: [
      { wave: "sine", pitch: 0.22, volume: 0.7, seconds: 0.32, bend: 1.8 },
      { wave: "triangle", pitch: 0.8, volume: 0.13, seconds: 0.04 },
    ],
  },
} satisfies Record<string, Sound>;

export type SoundName = keyof typeof SOUNDS;

export const SOUND_NAMES = Object.keys(SOUNDS) as SoundName[];

type StrikeOptions = {
  sound: SoundName;
  note: number;
  isDownbeat: boolean;
  volume: number;
  /** On the audio clock. */
  time: number;
};

export function playStrike(
  output: AudioNode,
  { sound, note, isDownbeat, volume, time }: StrikeOptions,
) {
  const { context } = output;
  const frequency = 440 * 2 ** ((note - 69) / 12);
  const tones: Tone[] = SOUNDS[sound][isDownbeat ? "downbeat" : "beat"];

  for (const tone of tones) {
    const { pitch, seconds, bend = 1 } = tone;
    const oscillator = new OscillatorNode(context, { type: tone.wave });
    oscillator.frequency
      .setValueAtTime(frequency * pitch * bend, time)
      .exponentialRampToValueAtTime(frequency * pitch, time + BEND_SECONDS);

    const envelope = new GainNode(context, { gain: 0 });
    envelope.gain
      .setValueAtTime(SILENCE, time)
      .exponentialRampToValueAtTime(tone.volume * volume, time + ATTACK)
      .exponentialRampToValueAtTime(SILENCE, time + seconds);

    oscillator.connect(envelope).connect(output);
    oscillator.start(time);
    oscillator.stop(time + seconds + 0.01);
  }
}
