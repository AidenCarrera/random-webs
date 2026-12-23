import * as Tone from "tone";

import {
  DEFAULT_SOUND,
  RANGES,
  WAVEFORMS,
  type Division,
  type Sound,
} from "./sound";

// Quick taps still ring for this long, in seconds.
const SHORTEST_NOTE = 0.25;
const FADE_OUT = 0.05;
// Browsers make every compressed sound this much louder, in decibels.
const LIMITER_GAIN = 0.57;

export class Synth {
  private voices = new Tone.PolySynth(Tone.Synth, {
    envelope: { attack: 0.05, decay: 0.2, sustain: 0.3, release: 1 },
  });
  private echo = new Tone.FeedbackDelay({ feedback: 0.5 });
  private reverb = new Tone.Reverb(3);
  private output = new Tone.Volume();
  // Only acts on sound that would clip, such as big chords.
  private limiter = new Tone.Compressor({
    threshold: -1,
    ratio: 20,
    knee: 0,
    attack: 0.003,
    release: 0.1,
  }).toDestination();

  /** When each sustained note started. */
  private sustained = new Map<string, number>();

  private arpNotes: string[] = [];
  private arpStep = 0;
  private arp = new Tone.Loop((time) => {
    const note = this.arpNotes[this.arpStep++ % this.arpNotes.length];
    this.voices.triggerAttackRelease(note, this.arp.interval, time);
    Tone.getDraw().schedule(() => this.onArpNote(note), time);
  }).start(0);

  constructor(private onArpNote: (note: string) => void) {
    this.voices.chain(this.echo, this.reverb, this.output, this.limiter);
  }

  setSound({ waveform, volume, reverb, echo, echoTime, tempo }: Sound) {
    this.voices.set({ oscillator: { type: waveform } });
    this.voices.volume.value = WAVEFORMS[waveform].gain;
    this.output.volume.value =
      volume === RANGES.volume.min ? -Infinity : volume - LIMITER_GAIN;
    this.reverb.wet.value = reverb;
    this.echo.wet.value = echo;
    // The echo time is worked out from the tempo, so the tempo goes first.
    Tone.getTransport().bpm.value = tempo;
    this.echo.delayTime.value = echoTime;
  }

  /** Sustains exactly these notes, or cycles through them at `arpRate`. */
  play(notes: string[], arpRate: Division | null) {
    this.sustain(arpRate ? [] : notes);
    this.arpeggiate(arpRate ? notes : [], arpRate);
  }

  private sustain(notes: string[]) {
    // Tone's default start time adds a tenth of a second of lag.
    const now = Tone.immediate();

    for (const [note, start] of this.sustained) {
      if (notes.includes(note)) continue;
      this.voices.triggerRelease(note, Math.max(now, start + SHORTEST_NOTE));
      this.sustained.delete(note);
    }
    for (const note of notes) {
      if (this.sustained.has(note)) continue;
      this.voices.triggerAttack(note, now);
      this.sustained.set(note, now);
    }
  }

  private arpeggiate(notes: string[], rate: Division | null) {
    const transport = Tone.getTransport();
    this.arpNotes = notes;
    if (rate) this.arp.interval = rate;

    const isPlaying = transport.state === "started";
    if (notes.length === 0 && isPlaying) transport.stop();
    if (notes.length > 0 && !isPlaying) {
      this.arpStep = 0;
      transport.start();
    }
  }

  dispose() {
    // Other sites share this transport.
    const transport = Tone.getTransport();
    transport.stop();
    transport.bpm.value = DEFAULT_SOUND.tempo;
    this.arp.dispose();
    // Cutting the sound off at once would click.
    this.output.volume.rampTo(-Infinity, FADE_OUT);
    setTimeout(() => {
      this.voices.dispose();
      this.echo.dispose();
      this.reverb.dispose();
      this.output.dispose();
      this.limiter.dispose();
    }, FADE_OUT * 2000);
  }
}
