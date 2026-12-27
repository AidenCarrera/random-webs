import type { Command, Report } from "../engine/engine.ts";
import type { PunchName } from "../engine/punch.ts";
import type { Target } from "../engine/sequencer.ts";
import type { Sample } from "../engine/voice.ts";
import type { TimedReport } from "../engine/worklet.ts";
import { setAudioSession } from "./audio-session.ts";
import type { Beat } from "./beat.ts";
import { getSound, getSoundUrl } from "./sounds.ts";

const WORKLET_URL = "/beat-maker/engine/worklet.ts";
/** Only for the fallback below. Smaller blocks would crackle. */
const FALLBACK_BLOCK = 1024;
const UNPITCHED = 60;

/** The page's side of the engine: loads sounds, passes on edits, tells time. */
export class Player {
  report: Report = {
    isPlaying: false,
    step: 0,
    origin: 0,
    section: null,
    launches: 0,
    peaks: {},
    masterPeak: 0,
  };
  private reportTime = 0;
  private context = new AudioContext({ latencyHint: "interactive" });
  private beat: Beat;
  private send: (command: Command, transfer?: Transferable[]) => void;
  /** The sounds that are ready, for drawing them without a wait. */
  readonly samples = new Map<string, Sample | null>();
  private loading = new Map<string, Promise<Sample | null>>();
  /** Sounds from the visitor's own files. */
  private files = new Map<string, Blob>();
  private listeners = new Set<() => void>();

  constructor(beat: Beat, files: { id: string; file: Blob }[]) {
    this.beat = beat;
    for (const { id, file } of files) this.files.set(id, file);

    setAudioSession("playback");

    const waiting: [Command, Transferable[]?][] = [];
    this.send = (...args) => waiting.push(args);
    void this.connect().then((send) => {
      this.send = send;
      for (const args of waiting) send(...args);
    });
    for (const { sound } of beat.tracks) void this.load(sound);
  }

  get sampleRate() {
    return this.context.sampleRate;
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  /** Has to happen in a click or key press, or browsers won't allow sound. */
  wake = () => {
    if (this.context.state !== "running") void this.context.resume();
  };

  close() {
    void this.context.close();
  }

  setBeat(beat: Beat) {
    const changes = Object.fromEntries(
      Object.entries(beat).filter(
        ([key, value]) => this.beat[key as keyof Beat] !== value,
      ),
    );
    this.beat = beat;
    if (Object.keys(changes).length === 0) return;
    for (const { sound } of beat.tracks) void this.load(sound);
    this.send({ type: "update", changes });
  }

  play(target: Target) {
    this.wake();
    this.send({ type: "play", target });
  }

  launch(target: Target) {
    this.send({ type: "launch", target });
  }

  stop() {
    this.send({ type: "stop" });
  }

  press(trackId: string, pitch: number, velocity: number) {
    this.wake();
    this.send({ type: "press", trackId, pitch, velocity });
  }

  release(trackId: string, pitch: number) {
    this.send({ type: "release", trackId, pitch });
  }

  punch(name: PunchName, isHeld: boolean) {
    this.send({ type: "punch", name, isHeld });
  }

  setMetronome(isOn: boolean) {
    this.send({ type: "metronome", isOn });
  }

  async preview(id: string) {
    this.wake();
    await this.load(id);
    this.send({ type: "preview", id });
  }

  /** Makes a file from the visitor playable under an id. */
  addFile(id: string, file: Blob) {
    this.files.set(id, file);
  }

  decode = (data: ArrayBuffer) => this.context.decodeAudioData(data);

  /** Resolves to null for a sound that is missing or broken. */
  load(id: string) {
    let loading = this.loading.get(id);
    if (!loading) {
      loading = this.fetchSample(id)
        .catch(() => null)
        .then((sample) => {
          this.samples.set(id, sample);
          return sample;
        });
      this.loading.set(id, loading);
    }
    return loading;
  }

  /** Waits for the sounds of the beat, so the first bar has all of them. */
  loadAll() {
    return Promise.all(this.beat.tracks.map(({ sound }) => this.load(sound)));
  }

  /** The step that comes out of the speakers right now, or a moment ago. */
  getStep(performanceTime = performance.now()) {
    const { step, isPlaying } = this.report;
    if (!isPlaying) return step;
    const heard = this.getHeardSeconds() + this.toSeconds(performanceTime);
    return step + ((heard - this.reportTime) * this.beat.bpm * 4) / 60;
  }

  private toSeconds(performanceTime: number) {
    return (performanceTime - performance.now()) / 1000;
  }

  private getHeardSeconds() {
    const { contextTime = 0, performanceTime = 0 } =
      this.context.getOutputTimestamp();
    const { currentTime, state } = this.context;
    if (state !== "running" || contextTime === 0) return currentTime;
    // The timestamp only moves in steps, and is out of date after a pause.
    return Math.min(currentTime, contextTime - this.toSeconds(performanceTime));
  }

  private async fetchSample(id: string): Promise<Sample> {
    const file = this.files.get(id);
    const data = file
      ? await file.arrayBuffer()
      : await fetch(getSoundUrl(id)).then((response) => response.arrayBuffer());
    const buffer = await this.decode(data);
    const channels = Array.from(
      { length: Math.min(2, buffer.numberOfChannels) },
      (_, i) => buffer.getChannelData(i),
    );
    const { note = UNPITCHED, isLoop } = getSound(id) ?? {};
    const sample = { channels, root: note, isLoop };
    const copies = channels.map((channel) => channel.slice());
    this.send(
      { type: "load", id, sample: { ...sample, channels: copies } },
      copies.map(({ buffer: copy }) => copy),
    );
    return sample;
  }

  private receive = ({ report, time }: TimedReport) => {
    this.report = report;
    this.reportTime = time;
    for (const listener of this.listeners) listener();
  };

  private async connect(): Promise<Player["send"]> {
    const { context, beat } = this;
    if (!context.audioWorklet) return this.connectFallback();

    await context.audioWorklet.addModule(WORKLET_URL);
    const node = new AudioWorkletNode(context, "beat-engine", {
      numberOfInputs: 0,
      outputChannelCount: [2],
      processorOptions: { beat },
    });
    node.port.onmessage = ({ data }: MessageEvent<TimedReport>) =>
      this.receive(data);
    node.connect(context.destination);
    return (command, transfer = []) => node.port.postMessage(command, transfer);
  }

  /** Plain http pages, like a phone on the dev server, don't get worklets. */
  private async connectFallback(): Promise<Player["send"]> {
    const { context, beat } = this;
    const { Engine } = await import("../engine/engine.ts");
    let time = 0;
    const engine = new Engine(beat, context.sampleRate, (report) =>
      this.receive({ report, time }),
    );
    const node = context.createScriptProcessor(FALLBACK_BLOCK, 0, 2);
    node.onaudioprocess = ({ playbackTime, outputBuffer }) => {
      time = playbackTime;
      engine.render(
        outputBuffer.getChannelData(0),
        outputBuffer.getChannelData(1),
      );
    };
    node.connect(context.destination);
    return (command) => engine.receive(command);
  }
}
