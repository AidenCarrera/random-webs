import type { Beat, Scene } from "../lib/beat.ts";
import { getClipPattern, STEPS_PER_BAR, toHits, type Hit } from "./timing.ts";

/** What to play next: a scene on repeat, or the song from a section on. */
export type Target = { scene: Scene } | { section: number };

type OnHit = (trackId: string, hit: Hit, frame: number) => void;

/** Repeats itself for the same seed, so rolls and exports agree on a note. */
function getChance(seed: number) {
  const value = Math.sin(seed * 127.1) * 43758.5453;
  return value - Math.floor(value);
}

/**
 * Finds the exact audio frame of every hit. Time is counted in steps from one
 * anchor, and never added up bit by bit, so it can't drift.
 */
export class Sequencer {
  isPlaying = false;
  /** Where the current scene or section started. */
  origin = 0;
  section: number | null = null;
  /** How many times something new took over. */
  launches = 0;
  private beat: Beat;
  private scene: Scene | null = null;
  private next: Target | null = null;
  private nextBar = 0;
  private anchor = 0;
  private frames = 0;
  private hits = new WeakMap<object, Hit[]>();
  private sampleRate: number;
  private onHit: OnHit;

  constructor(beat: Beat, sampleRate: number, onHit: OnHit) {
    this.beat = beat;
    this.sampleRate = sampleRate;
    this.onHit = onHit;
  }

  get stepsPerFrame() {
    return (this.beat.bpm * 4) / 60 / this.sampleRate;
  }

  get step() {
    return this.anchor + this.frames * this.stepsPerFrame;
  }

  update(changes: Partial<Beat>) {
    // The old tempo counts up to here, and the new one takes over.
    this.anchor = this.step;
    this.frames = 0;
    if (changes.swing !== undefined) this.hits = new WeakMap();
    Object.assign(this.beat, changes);
  }

  play(target: Target) {
    this.isPlaying = true;
    this.next = target;
    this.scene = null;
    this.anchor = 0;
    this.frames = 0;
    this.nextBar = 0;
  }

  stop() {
    this.isPlaying = false;
    this.next = null;
  }

  /** Takes over on the next bar line. */
  launch(target: Target) {
    this.next = target;
  }

  advance(frames: number) {
    if (!this.isPlaying) return;
    const blockStart = this.step;
    this.frames += frames;
    const blockEnd = this.step;
    let from = blockStart;
    while (from < blockEnd) {
      const to = Math.min(blockEnd, this.nextBar);
      this.playBetween(from, to, blockStart);
      if (to === this.nextBar) this.startBar();
      from = to;
    }
  }

  private startBar() {
    const bar = this.nextBar;
    this.nextBar += STEPS_PER_BAR;
    if (this.next) {
      const isSamePattern =
        "scene" in this.next &&
        this.section === null &&
        this.next.scene.pattern === this.scene?.pattern;
      // Swapping single clips keeps the place in the pattern.
      if (!isSamePattern) this.origin = bar;
      if ("scene" in this.next) {
        this.scene = this.next.scene;
        this.section = null;
      } else {
        this.section = this.next.section;
      }
      this.next = null;
      this.launches++;
    } else if (this.section !== null) {
      const section = this.beat.song[this.section];
      if (!section || bar - this.origin >= section.bars * STEPS_PER_BAR) {
        this.origin = bar;
        this.section = (this.section + 1) % Math.max(1, this.beat.song.length);
      }
    }
  }

  private playBetween(from: number, to: number, blockStart: number) {
    const scene =
      this.section === null ? this.scene : this.beat.song[this.section];
    if (!scene || from === to) return;
    this.beat.tracks.forEach((track, trackIndex) => {
      const patternId = getClipPattern(scene, track.id);
      // One that was just deleted makes way for the first, like on screen.
      const pattern =
        this.beat.patterns.find(({ id }) => id === patternId) ??
        (patternId && this.beat.patterns[0]);
      if (!pattern) return;
      const notes = pattern.clips[track.id];
      if (!notes) return;

      const length = pattern.bars * STEPS_PER_BAR;
      const cycle = Math.floor((from - this.origin) / length);
      const start = this.origin + cycle * length;
      for (const hit of this.getHits(notes)) {
        const time = start + hit.time;
        if (time < from || time >= to || hit.time >= length) continue;
        const seed = hit.note.at + trackIndex * 71 + cycle * 977 + 1;
        if (hit.note.chance < 1 && getChance(seed) >= hit.note.chance) continue;
        const frame = Math.round((time - blockStart) / this.stepsPerFrame);
        this.onHit(track.id, hit, frame);
      }
    });
  }

  private getHits(notes: Beat["patterns"][number]["clips"][string]) {
    let hits = this.hits.get(notes);
    if (!hits) {
      hits = toHits(notes, this.beat.swing);
      this.hits.set(notes, hits);
    }
    return hits;
  }
}
