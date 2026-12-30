import { Color, MathUtils, Vector2 } from "three";

import { FILE_TYPES, getFileType } from "./file-types";
import type { Author, Change } from "./history";
import { getStemLength } from "./physics";

export const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

const FILE_STIFFNESS = 70;
/** High enough that files don't swing past their place. */
const FILE_DAMPING = 17;
/** How fast a new folder settles down. */
const REST_SPEED = 0.8;
const DRIFT_SPEED = 26;
const GROW_SPEED = 7;
const FADE_SPEED = 1.6;

/** What things start to grow from, and too small to see. */
const SEED_SIZE = 0.03;

/** How long a new branch is at first. */
const STUB_LENGTH = 12;

/** Directions to try for a new branch, on either side of straight ahead. */
const DIRECTIONS = 15;
const DIRECTION_GAP = 0.2;
/** More space than this around a new branch is no better. */
const ENOUGH_SPACE = 45;
/** How much space makes up for turning a branch by a radian. */
const TURN_COST = 22;

const { damp } = MathUtils;

const direction = new Vector2();
const target = new Vector2();

const dirname = (path: string) =>
  path.slice(0, Math.max(0, path.lastIndexOf("/")));
const basename = (path: string) => path.slice(path.lastIndexOf("/") + 1);

export class File {
  isAlive = false;
  /** Who touched it last, and in which commit. */
  author: Author | null = null;
  touched = 0;
  /** Lines of code. */
  lines = 0;
  /** How many commits touched it. */
  edits = 0;

  readonly position: Vector2;
  readonly velocity = new Vector2();
  readonly color = new Color(0);
  /** From 0 when gone to 1 when grown. */
  size = 0;
  /** From 1 when just touched to 0. */
  flash = 0;

  constructor(
    public path: string,
    public folder: Folder,
  ) {
    this.position = folder.position.clone();
  }

  get name() {
    return basename(this.path);
  }

  get type() {
    return getFileType(this.name);
  }
}

export type TopFile = { path: string; count: number };

/** Where files start, clear of the icon in the middle. */
const FOLDER_CORE = 11;
const ROOT_CORE = 19;
/** How far apart files are, more or less. */
const FILE_SPACING = 4.1;

export class Folder {
  readonly children: Folder[] = [];
  readonly depth: number;
  /** Each keeps its place, so new ones go around the outside. */
  files: File[] = [];
  /** Living files in here, however deep. */
  count = 0;

  readonly position = new Vector2();
  readonly velocity = new Vector2();
  /** How the other folders push it around. */
  readonly push = new Vector2();
  /** Which folder this grows on, if that one is being pushed. */
  pushed: Folder | null = null;
  /** How far it went in the last step, including what it grows on. */
  readonly shift = new Vector2();
  /** From 1 when new and free to move to 0 when settled. */
  unrest = 0;
  /** Whether it has been given a place among the others. */
  isPlaced = true;
  /** Points away from the parent. */
  readonly facing = new Vector2(0, 1);
  /** Which way to grow. Only for branches of the root. */
  readonly aim = new Vector2(0, 1);
  size = 0;
  radius = 0;
  /** From 1 when someone just came through to 0. */
  heat = 0;
  /** A mix of the colors in here, for the branch that leads to it. */
  readonly color = new Color(0);

  constructor(
    readonly path: string,
    readonly parent: Folder | null,
  ) {
    this.depth = parent ? parent.depth + 1 : 0;
    parent?.children.push(this);
  }

  get name() {
    return basename(this.path);
  }

  /** Half as wide as its icon. */
  get icon() {
    return this.parent ? 4.6 + Math.min(2.4, Math.sqrt(this.count) * 0.11) : 12;
  }

  /** How far from the middle its files reach, or one of them is. */
  private getReach(files: number) {
    const core = this.parent ? FOLDER_CORE : ROOT_CORE;
    return Math.hypot(core, Math.sqrt(files) * FILE_SPACING);
  }

  update(seconds: number) {
    this.size = damp(this.size, this.count > 0 ? 1 : 0, 5, seconds);
    this.heat = damp(this.heat, 0, 1.1, seconds);
    this.unrest = damp(this.unrest, 0, REST_SPEED, seconds);
    const { length } = this.files;
    const radius = length > 0 ? this.getReach(length) : this.icon;
    this.radius = damp(this.radius, radius, 6, seconds);

    // Arranged like the seeds of a sunflower, from the inside out.
    const heading = this.facing.angle();
    for (const [index, file] of this.files.entries()) {
      const angle = heading + index * GOLDEN_ANGLE;
      target
        .set(Math.cos(angle), Math.sin(angle))
        .multiplyScalar(this.getReach(index + 0.5))
        .add(this.position);
      file.velocity
        .addScaledVector(target.sub(file.position), FILE_STIFFNESS * seconds)
        .multiplyScalar(Math.exp(-FILE_DAMPING * seconds));
      file.position.addScaledVector(file.velocity, seconds);
    }
  }
}

/** Drops something that got too small to see. Returns whether it did. */
function removeIfFaded(item: File | Folder) {
  if (item.size > SEED_SIZE / 2) return false;
  item.size = 0;
  return true;
}

/** The folders and files of a repository, as they come and go. */
export class Tree {
  readonly root = new Folder("", null);
  /** Everything there is, even on its way out. Parents come first. */
  folders: Folder[] = [this.root];
  files: File[] = [];
  readonly typeCounts = FILE_TYPES.map(() => 0);
  /** Lines of code by file type. */
  readonly lineCounts = FILE_TYPES.map(() => 0);
  /** How many files each author was the last to touch, by id. */
  readonly authorCounts = new Map<string, number>();
  fileCount = 0;

  private readonly folderByPath = new Map([["", this.root]]);
  private readonly fileByPath = new Map<string, File>();

  get folderCount() {
    return this.folders.filter(({ count, parent }) => parent && count > 0)
      .length;
  }

  has(path: string) {
    return this.fileByPath.get(path)?.isAlive ?? false;
  }

  /** The deepest folder on the way to a path that has grown already. */
  findFolder(path: string): Folder {
    let folder: Folder | undefined;
    do {
      path = dirname(path);
      folder = this.folderByPath.get(path);
    } while (!folder || (folder.parent && folder.count === 0));
    return folder;
  }

  private getFolder(path: string): Folder {
    let folder = this.folderByPath.get(path);
    if (!folder) {
      folder = new Folder(path, this.getFolder(dirname(path)));
      this.folderByPath.set(path, folder);
    }
    return folder;
  }

  private getFile(path: string): File {
    let file = this.fileByPath.get(path);
    if (!file) {
      file = new File(path, this.getFolder(dirname(path)));
      this.fileByPath.set(path, file);
    }
    return file;
  }

  /** Follows a file to its new path, if it was here at all. */
  private rename(from: string, path: string): File {
    const file = this.fileByPath.get(from);
    if (!file?.isAlive || from === path) return this.getFile(path);

    const replaced = this.fileByPath.get(path);
    if (replaced) this.remove(replaced);
    this.remove(file);
    this.fileByPath.delete(from);
    file.path = path;
    file.folder = this.getFolder(dirname(path));
    this.fileByPath.set(path, file);
    return file;
  }

  private add(file: File) {
    if (file.isAlive) return;
    file.isAlive = true;
    if (file.size === 0) {
      file.size = SEED_SIZE;
      file.position.copy(file.folder.position);
      file.velocity.set(0, 0);
      this.files.push(file);
    }
    file.folder.files.push(file);
    this.fileCount++;
    this.typeCounts[file.type]++;
    this.lineCounts[file.type] += file.lines;
    const grown: Folder[] = [];
    for (let up: Folder | null = file.folder; up; up = up.parent) {
      up.count++;
      if (up.size > 0) continue;
      up.size = SEED_SIZE;
      if (!up.parent) continue;
      up.radius = 0;
      up.unrest = 1;
      up.isPlaced = false;
      up.parent.unrest = 1;
      grown.unshift(up);
    }
    this.folders.push(...grown);
  }

  private remove(file: File) {
    if (!file.isAlive) return;
    file.isAlive = false;
    this.setAuthor(file, null);
    // The outermost one takes the empty place, and the rest can stay.
    const { files } = file.folder;
    files[files.indexOf(file)] = files.at(-1)!;
    files.pop();
    this.fileCount--;
    this.typeCounts[file.type]--;
    this.lineCounts[file.type] -= file.lines;
    for (let up: Folder | null = file.folder; up; up = up.parent) up.count--;
  }

  private setAuthor(file: File, author: Author | null) {
    const count = (id: string, amount: number) =>
      this.authorCounts.set(id, (this.authorCounts.get(id) ?? 0) + amount);
    if (file.author) count(file.author.id, -1);
    if (author) count(author.id, 1);
    file.author = author;
  }

  private edit(file: File, { kind, lines = 0 }: Change) {
    const before = file.lines;
    // Two branches can add the same file.
    file.lines = Math.max(0, (kind === "added" ? 0 : before) + lines);
    file.edits++;
    this.lineCounts[file.type] += file.lines - before;
  }

  /** The living file with the most lines or edits, if any has some. */
  findTop(by: "lines" | "edits"): TopFile | null {
    let top: TopFile | null = null;
    for (const file of this.files) {
      if (file.isAlive && file[by] > (top?.count ?? 0)) {
        top = { path: file.path, count: file[by] };
      }
    }
    return top;
  }

  apply(change: Change, commit: number, author: Author): File {
    const file =
      change.kind === "moved"
        ? this.rename(change.from, change.path)
        : this.getFile(change.path);
    if (change.kind === "removed") {
      this.remove(file);
      file.lines = 0;
      file.edits = 0;
    } else {
      this.add(file);
      this.edit(file, change);
    }
    file.touched = commit;
    if (file.isAlive) this.setAuthor(file, author);
    return file;
  }

  /** Lets folders that just appeared grow out of their parent. */
  unfold(folder = this.root) {
    for (const child of folder.children) {
      if (child.count === 0) continue;
      if (!child.isPlaced) {
        child.isPlaced = true;
        if (folder.parent) this.face(child, folder);
        else child.facing.copy(child.aim);
        child.position.copy(folder.position);
        child.position.addScaledVector(child.facing, STUB_LENGTH);
        child.velocity.set(0, 0);
      }
      this.unfold(child);
    }
  }

  /** Turns a new branch to where there is space, or else like its parent. */
  private face(child: Folder, parent: Folder) {
    const length = getStemLength(child, parent);
    const spots = this.folders
      .filter((other) => other.isPlaced && other !== child && other !== parent)
      .map((other) => {
        const spot = other.position.clone();
        // Those that just started to grow will be farther out as well.
        if (
          other.parent === parent &&
          spot.distanceTo(parent.position) < length
        )
          spot.copy(parent.position).addScaledVector(other.facing, length);
        return { spot, reach: other.radius + child.radius };
      });

    // Never quite the same way for two of them, or they couldn't part.
    const shift = (parent.children.indexOf(child) * GOLDEN_ANGLE) % 1;
    const heading = parent.facing.angle() + (shift - 0.5) * DIRECTION_GAP;
    let best = -Infinity;
    for (let index = 0; index < DIRECTIONS; index++) {
      const side = index % 2 === 0 ? 1 : -1;
      const turn = Math.ceil(index / 2) * DIRECTION_GAP;
      const angle = heading + turn * side;
      direction.set(Math.cos(angle), Math.sin(angle));
      target.copy(parent.position).addScaledVector(direction, length);
      let space = ENOUGH_SPACE;
      for (const { spot, reach } of spots) {
        space = Math.min(space, spot.distanceTo(target) - reach);
      }
      const score = space - turn * TURN_COST;
      if (score <= best) continue;
      best = score;
      child.facing.copy(direction);
    }
  }

  /** Back to an empty repository. What was there is left to fade out. */
  clear() {
    for (const file of this.files) {
      file.isAlive = false;
      file.author = null;
      file.lines = 0;
      file.edits = 0;
    }
    this.authorCounts.clear();
    for (const folder of this.folders) {
      folder.files = [];
      folder.count = 0;
    }
    this.typeCounts.fill(0);
    this.lineCounts.fill(0);
    this.fileCount = 0;
  }

  update(seconds: number) {
    for (const folder of this.folders) folder.update(seconds);
    for (const file of this.files) {
      file.flash = damp(file.flash, 0, 2.2, seconds);
      if (file.isAlive) {
        file.size = damp(file.size, 1, GROW_SPEED, seconds);
        continue;
      }
      // Drifts away like a dandelion seed.
      file.size -= FADE_SPEED * file.size * seconds + 0.1 * seconds;
      file.velocity.multiplyScalar(Math.exp(-1.5 * seconds));
      file.velocity.y += DRIFT_SPEED * seconds;
      file.position.addScaledVector(file.velocity, seconds);
    }

    this.files = this.files.filter(
      (file) => file.isAlive || !removeIfFaded(file),
    );
    this.folders = this.folders.filter(
      (folder) =>
        folder === this.root || folder.count > 0 || !removeIfFaded(folder),
    );
  }
}
