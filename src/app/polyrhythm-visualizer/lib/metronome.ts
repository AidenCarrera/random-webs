import { getCycleSeconds, getRhythm, getStrikes, type Layer } from "./rhythms";
import { playStrike, type SoundName } from "./sounds";

const VOLUME = 0.34;
const TICK_MS = 25;
// Beats are booked this far ahead on the audio clock, so a slow frame can't
// make them late. Hidden tabs only get a turn about once a second.
const LOOKAHEAD_SECONDS = 0.1;
const HIDDEN_LOOKAHEAD_SECONDS = 1.5;
// Without a moment to warm up, the first beat gets cut off.
const LEAD_IN_SECONDS = 0.05;

export type Pattern = {
  layers: Layer[];
  bpm: number;
  sound: SoundName;
  isMuted: boolean;
};

/** Plays the layers. The audio clock decides the time, for eyes and ears. */
export class Metronome {
  private context?: AudioContext;
  private output?: GainNode;
  private timer?: ReturnType<typeof setInterval>;
  private pattern?: Pattern;
  /** Where the current tempo took over. */
  private anchor = { seconds: 0, position: 0 };
  private bookedTo = 0;
  private heard = 0;

  /** Cycles since the start, as heard right now. */
  get position() {
    // Speakers lag behind the clock, but the music never runs backward.
    this.heard = Math.max(this.heard, this.toPosition(this.heardSeconds));
    return this.heard;
  }

  play() {
    if (!this.context) {
      this.context = new AudioContext();
      this.restart();
    }
    void this.context.resume();
    this.timer = setInterval(this.book, TICK_MS);
    document.addEventListener("visibilitychange", this.changeVisibility);
    this.book();
  }

  /** Stops the audio clock itself, so it carries on from the same spot. */
  pause() {
    clearInterval(this.timer);
    document.removeEventListener("visibilitychange", this.changeVisibility);
    void this.context?.suspend();
  }

  restart() {
    this.bookedTo = 0;
    this.heard = 0;
    if (!this.context) return;
    this.anchor = {
      seconds: this.context.currentTime + LEAD_IN_SECONDS,
      position: 0,
    };
    this.cancelBooked();
  }

  setPattern(pattern: Pattern) {
    // Booked beats keep the old tempo, and the new one starts right after.
    this.anchor = {
      seconds: this.toSeconds(this.bookedTo),
      position: this.bookedTo,
    };
    this.pattern = pattern;
    this.output?.gain.setTargetAtTime(
      this.volume,
      this.output.context.currentTime,
      0.01,
    );
  }

  close() {
    this.pause();
    void this.context?.close();
    this.context = undefined;
    this.output = undefined;
  }

  private get volume() {
    return this.pattern?.isMuted ? 0 : VOLUME;
  }

  private get cycleSeconds() {
    return getCycleSeconds(this.pattern?.bpm ?? 60);
  }

  private get heardSeconds() {
    if (!this.context) return 0;
    const { contextTime = 0, performanceTime = 0 } =
      this.context.getOutputTimestamp();
    if (this.context.state !== "running" || contextTime === 0) {
      return contextTime;
    }
    // The timestamp only moves in steps, and the time since fills them in.
    const seconds = contextTime + (performance.now() - performanceTime) / 1000;
    // Right after a pause it can be out of date, and far too high.
    return Math.min(this.context.currentTime, seconds);
  }

  private changeVisibility = () => {
    if (!document.hidden && this.context) {
      // Phones stop the sound for calls and locked screens.
      void this.context.resume();
      this.bookedTo = this.toPosition(this.context.currentTime);
      this.cancelBooked();
    }
    this.book();
  };

  /** Swaps the output out, and every booked beat goes down with the old one. */
  private cancelBooked() {
    if (!this.context) return;
    this.output?.disconnect();
    this.output = new GainNode(this.context, { gain: this.volume });
    this.output.connect(this.context.destination);
  }

  private toPosition = (seconds: number) =>
    this.anchor.position + (seconds - this.anchor.seconds) / this.cycleSeconds;

  private toSeconds = (position: number) =>
    this.anchor.seconds + (position - this.anchor.position) * this.cycleSeconds;

  private book = () => {
    const { context, output, pattern } = this;
    if (!context || !output || !pattern) return;

    const lookahead = document.hidden
      ? HIDDEN_LOOKAHEAD_SECONDS
      : LOOKAHEAD_SECONDS;
    const now = this.toPosition(context.currentTime);
    const end = this.toPosition(context.currentTime + lookahead);
    // After a freeze, beats that are long gone would all sound at once.
    const start = Math.max(this.bookedTo, now);
    if (end <= start) return;

    const { layers, sound } = pattern;
    for (const { count, beat, position } of getStrikes(layers, start, end)) {
      playStrike(output, {
        sound,
        note: getRhythm(count).note,
        isDownbeat: beat === 0,
        // A pair plays at full volume, and more layers make room for each other.
        volume: Math.min(1, Math.sqrt(2 / layers.length)),
        time: this.toSeconds(position),
      });
    }
    this.bookedTo = end;
  };
}
