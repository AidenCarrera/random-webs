import { Effects } from "./effects";
import type { Change, Commit, History } from "./history";
import { Physics, type Shape } from "./physics";
import { Runner } from "./runner";
import { Schedule } from "./schedule";
import { Tree, type TopFile } from "./tree";

const MAX_STEP = 1 / 30;
/** Even a tiny commit takes this long to act out. */
const MIN_WINDOW = 0.75;
/** The share of that spent getting there. */
const TRAVEL = 0.3;
/** A crowd leaves one by one. A small team stays around. */
const SMALL_TEAM = 6;
const LINGER_SECONDS = 2.5;
const SETTLE_SECONDS = 6;
/** Steps to take during a jump, and after it. */
const UNSEEN_STEPS = 300;
const RESTING_STEPS = 60;

type Task = { due: number; change: Change; commit: number; runner: Runner };

export type Summary = {
  /** How many commits have started. */
  cursor: number;
  isPlaying: boolean;
  files: number;
  folders: number;
  people: number;
  /** Files by type, and by the id of whoever touched them last. */
  typeCounts: number[];
  authorCounts: ReadonlyMap<string, number>;
  /** Lines of code, in total and by file type. */
  lines: number;
  lineCounts: number[];
  longest: TopFile | null;
  mostEdited: TopFile | null;
};

/** Moves first, to make way. Then neighbors in a row, to save running. */
const getRoute = (changes: Change[]) =>
  changes.toSorted(
    (a, b) =>
      Number(b.kind === "moved") - Number(a.kind === "moved") ||
      a.path.localeCompare(b.path),
  );

/** Acts out a repository's history. */
export class Show {
  readonly tree = new Tree();
  readonly physics = new Physics();
  readonly effects = new Effects();
  readonly schedule: Schedule;
  /** Everyone who has made a commit so far, by id. */
  readonly runners = new Map<string, Runner>();
  isPlaying = false;

  /** Changes whenever there is something new to tell. */
  summary: Summary;

  private readonly commits: Commit[];
  private speed = 1;
  private time = 0;
  /** Commits whose changes have been handed out. */
  private started = 0;
  private tasks: Task[] = [];
  /** When each path changes last, among the tasks handed out. */
  private readonly dueByPath = new Map<string, number>();
  /** Everyone who has ever appeared, so they survive going back in time. */
  private readonly cast = new Map<string, Runner>();
  /** Whoever the camera follows, who never leaves. */
  private star: Runner | null = null;
  /** Counts down while things find their place after a jump or the end. */
  private settling = 0;
  private readonly listeners = new Set<() => void>();

  constructor(readonly history: History) {
    this.commits = history.commits;
    this.schedule = new Schedule(this.commits);
    this.summary = this.summarize();
  }

  get progress() {
    return this.schedule.getProgress(this.time);
  }

  private get isOver() {
    return this.time >= this.schedule.total;
  }

  get isFinished() {
    return this.isOver && this.tasks.length === 0;
  }

  /** Whether anything still has somewhere to go, even when paused. */
  get isMoving() {
    return this.isPlaying || this.settling > 0;
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getSummary = () => this.summary;

  private summarize(): Summary {
    return {
      cursor: this.started,
      isPlaying: this.isPlaying,
      files: this.tree.fileCount,
      folders: this.tree.folderCount,
      people: this.runners.size,
      typeCounts: [...this.tree.typeCounts],
      authorCounts: new Map(this.tree.authorCounts),
      lines: this.tree.lineCounts.reduce((total, lines) => total + lines, 0),
      lineCounts: [...this.tree.lineCounts],
      longest: this.tree.findTop("lines"),
      mostEdited: this.tree.findTop("edits"),
    };
  }

  private announce() {
    this.summary = this.summarize();
    for (const listener of this.listeners) listener();
  }

  play() {
    if (this.isFinished) this.seek(0);
    this.isPlaying = true;
    this.announce();
  }

  pause() {
    this.isPlaying = false;
    this.announce();
  }

  setSpeed(speed: number) {
    this.speed = speed;
  }

  follow(runner: Runner | null) {
    this.star = runner;
    // Brings them in, even when paused.
    if (runner) this.settling = SETTLE_SECONDS;
  }

  setShape(shape: Shape) {
    this.physics.shape = shape;
    for (const folder of this.tree.folders) folder.unrest = 1;
    this.settling = SETTLE_SECONDS;
  }

  /** Jumps to right after a number of commits. */
  seek(wanted: number) {
    const cursor = Math.min(this.commits.length, Math.max(0, wanted));
    const distance = cursor - this.started;
    for (const task of this.tasks) this.perform(task);
    this.tasks = [];
    if (distance < 0) {
      this.tree.clear();
      this.runners.clear();
      this.dueByPath.clear();
      this.effects.clear();
      this.started = 0;
    }
    // Going back, most of the tree is in place already.
    const pace = distance > 1 ? Math.min(2, UNSEEN_STEPS / distance) : 0;
    let steps = 0;
    for (; this.started < cursor; this.started++) {
      const { author, changes } = this.commits[this.started];
      const runner = this.getRunner(this.started);
      for (const change of getRoute(changes)) {
        runner.at = this.tree.apply(change, this.started, author).folder;
      }
      steps += pace;
      this.growUnseen(Math.floor(steps));
      steps %= 1;
    }
    this.unfold();
    // A single commit is worth watching.
    if (Math.abs(distance) > 1) this.growUnseen(RESTING_STEPS);
    for (const runner of this.runners.values()) {
      runner.destination = null;
      runner.at = this.tree.findFolder(`${runner.at.path}/`);
    }
    this.time = cursor === 0 ? 0 : this.schedule.getStart(cursor);
    this.settling = SETTLE_SECONDS;
    this.announce();
  }

  private unfold() {
    this.physics.aimLimbs(this.tree.root);
    this.tree.unfold();
  }

  /** Grows the tree like playing does, so a jump lands on one at rest. */
  private growUnseen(steps: number) {
    if (steps > 0) this.unfold();
    for (let step = 0; step < steps; step++) {
      this.physics.step(this.tree.folders, MAX_STEP, 1);
      this.tree.update(MAX_STEP);
    }
  }

  update(seconds: number) {
    if (!this.isMoving) return;
    if (this.isPlaying) this.advance(seconds * this.speed);
    const steps = Math.ceil(seconds / MAX_STEP);
    for (let index = 0; index < steps; index++) this.step(seconds / steps);
  }

  private advance(seconds: number) {
    this.time = Math.min(this.schedule.total, this.time + seconds);
    const hasStarted = this.startCommits();
    const isDue = ({ due }: Task) => due <= this.time || this.isOver;
    const due = this.tasks.filter(isDue);
    if (due.length > 0) {
      this.tasks = this.tasks.slice(due.length);
      for (const task of due) this.act(task);
    }
    if (hasStarted || due.length > 0) this.announce();
    if (!this.isFinished) return;
    this.settling = SETTLE_SECONDS;
    this.pause();
  }

  /** Hands out the work of every commit that has come up. */
  private startCommits(): boolean {
    const cursor = this.schedule.getCursor(this.time);
    if (cursor === this.started) return false;

    for (; this.started < cursor; this.started++) {
      const commit = this.started;
      const { changes } = this.commits[commit];
      const runner = this.getRunner(commit);
      const start = this.schedule.getStart(commit);
      const window = Math.max(MIN_WINDOW, this.schedule.getSlot(commit));
      getRoute(changes).forEach((change, index) => {
        const share = TRAVEL + ((1 - TRAVEL) * (index + 0.5)) / changes.length;
        // Commits can overlap, but not in what they do to the same file.
        const paths =
          change.kind === "moved" ? [change.path, change.from] : [change.path];
        const due = Math.max(
          start + window * share,
          ...paths.map((path) => this.dueByPath.get(path) ?? 0),
        );
        for (const path of paths) this.dueByPath.set(path, due);
        this.tasks.push({ due, change, commit, runner });
      });
    }
    this.tasks.sort((a, b) => a.due - b.due);
    return true;
  }

  private getRunner(commit: number): Runner {
    const { author } = this.commits[commit];
    let runner = this.runners.get(author.id);
    if (!runner) {
      runner =
        this.cast.get(author.id) ??
        new Runner(author, this.cast.size, this.tree.root);
      this.cast.set(author.id, runner);
      this.runners.set(author.id, runner);
    }
    return runner;
  }

  private perform({ change, commit }: Task) {
    return this.tree.apply(change, commit, this.commits[commit].author);
  }

  private act(task: Task) {
    const { change, runner } = task;
    const isKnown = this.tree.has(change.path);
    const file = this.perform(task);
    file.flash = 1;
    file.folder.heat = Math.max(file.folder.heat, 0.6);
    if (!isKnown) this.unfold();
    if (!isKnown && change.kind !== "moved" && file.isAlive) {
      // Thrown out by whoever made it.
      file.position.copy(runner.position);
      file.velocity.copy(runner.velocity).multiplyScalar(0.3);
    }
    this.effects.touch(file, change.kind, runner);
  }

  private step(seconds: number) {
    const { tree, runners } = this;
    const isCrowd = runners.size > SMALL_TEAM;
    for (const runner of runners.values()) runner.destination = null;
    for (const { runner, change } of this.tasks) {
      runner.destination ??= tree.findFolder(change.path);
    }
    for (const runner of runners.values()) {
      const isStaying = !isCrowd || runner === this.star;
      if (runner.presence < 0.02) {
        if (!runner.destination && !isStaying) continue;
        runner.arrive(runner.destination ?? runner.at);
      }
      const isLeaving = !isStaying && runner.idleSeconds > LINGER_SECONDS;
      runner.appear(!isLeaving, seconds);
      runner.update(seconds, Math.max(1, Math.sqrt(this.speed)));
    }

    this.physics.step(tree.folders, seconds);
    tree.update(seconds);
    this.effects.update(seconds);
    this.settling = Math.max(0, this.settling - seconds);
  }
}
