import { MathUtils, type Vector2 } from "three";

import type { CameraRig } from "./camera-rig";
import { getInitials } from "./history";
import type { Share } from "./paint";
import { Runner } from "./runner";
import type { Show } from "./show";
import { File, Folder } from "./tree";

const LABEL_COLOR = "#b9c6e0";
const BRIGHT_COLOR = "#f4f7ff";
const SHADOW_COLOR = "rgba(4, 6, 11, 0.85)";
const MAX_LABELS = 60;
/** How big a folder and what's in it have to look before its name shows up. */
const MIN_FOLDER_PIXELS = 14;
/** Zoomed in this far, a folder's name moves in between it and its files. */
const NEAR_SCALE = { min: 1.5, max: 3.5 };
/** How big a file has to look for the same. */
const MIN_FILE_PIXELS = 7;
/** Folders with this share of all files are always worth a name. */
const MAJOR_SHARE = 0.04;

/** However far away, the root is at least this big. */
const MIN_ROOT_PIXELS = 15;
/** A trunk that splits in two, as wide and tall as 24. */
const ROOT_BRANCH = "M7 7v10M17 9a3 3 0 0 1-3 3h-4a3 3 0 0 0-3 3";
const ROOT_BUDS = [
  [7, 5],
  [17, 7],
  [7, 19],
] as const;

export type Item = Runner | Folder | File;

type Box = { left: number; top: number; right: number; bottom: number };

const isApart = (a: Box, b: Box) =>
  a.left > b.right || a.right < b.left || a.top > b.bottom || a.bottom < b.top;

/** The people and names, drawn flat on top of the tree. */
export class Overlay {
  /** Gets a ring and always has its name shown. */
  highlight: Item | null = null;
  areLabelsShown = true;

  private readonly context: CanvasRenderingContext2D;
  private readonly rootBranch = new Path2D(ROOT_BRANCH);

  private taken: Box[] = [];
  /** Smaller in a crowd. */
  private faceSize = { min: 0, max: 0 };
  /** How visible each label is, so they fade instead of flicker. */
  private readonly shown = new Map<File | Folder, number>();
  private readonly avatars = new Map<string, HTMLImageElement>();

  constructor(
    readonly canvas: HTMLCanvasElement,
    private readonly rig: CameraRig,
    private readonly fontFamily: string,
    /** A face has arrived that wasn't there when it was drawn. */
    private readonly onAvatar: () => void,
  ) {
    this.context = canvas.getContext("2d")!;
  }

  private getAvatar(url: string | undefined) {
    if (!url) return null;
    let image = this.avatars.get(url);
    if (!image) {
      image = new Image();
      // Without this, the picture could no longer be exported.
      image.crossOrigin = "anonymous";
      image.referrerPolicy = "no-referrer";
      image.addEventListener("load", this.onAvatar);
      image.src = url;
      this.avatars.set(url, image);
    }
    return image.complete && image.naturalWidth > 0 ? image : null;
  }

  /** Follows the size of the camera's picture. */
  resize(density: number) {
    const { width, height } = this.rig.size;
    this.canvas.width = width * density;
    this.canvas.height = height * density;
    this.context.setTransform(density, 0, 0, density, 0, 0);
  }

  private locate({ x, y }: Vector2) {
    const { middle, scale, size } = this.rig;
    return {
      x: size.width / 2 + (x - middle.x) * scale,
      y: size.height / 2 - (y - middle.y) * scale,
    };
  }

  /** What is under the pointer, if anything. */
  pick(show: Show, x: number, y: number, reach: number): Item | null {
    let nearest: Item | null = null;
    let nearestDistance = Infinity;
    const consider = (item: Item, radius: number, bias: number) => {
      const spot = this.locate(item.position);
      const distance = Math.hypot(spot.x - x, spot.y - y);
      const allowed = Math.max(reach, radius * this.rig.scale);
      if (distance > allowed || distance + bias >= nearestDistance) return;
      nearest = item;
      nearestDistance = distance + bias;
    };
    for (const runner of show.runners.values()) {
      if (runner.presence > 0.3) consider(runner, 16, -100);
    }
    for (const file of show.tree.files) if (file.isAlive) consider(file, 2, 0);
    for (const folder of show.tree.folders) {
      if (folder.count > 0) consider(folder, folder.icon, 2);
    }
    return nearest;
  }

  /** `shares` go around the root. */
  draw(show: Show, shares: Share[], seconds: number) {
    this.taken = [];
    const { width, height } = this.rig.size;
    this.context.clearRect(0, 0, width, height);
    const runners = [...show.runners.values()]
      .filter(({ presence }) => presence > 0.02)
      .toSorted((a, b) => a.energy - b.energy);
    // Claimed first, so no label ends up behind a face.
    const room = 1 / (1 + runners.length * 0.06);
    this.faceSize = { min: 9 + 10 * room, max: 14 + 32 * room };
    const faces = runners.map((runner) => this.placeFace(runner));
    this.drawRoot(show.tree.root, shares);
    this.drawHighlight();
    if (this.areLabelsShown) this.drawLabels(show, seconds);
    runners.forEach((runner, index) =>
      this.drawFace(runner, faces[index], runners.length),
    );
  }

  private placeFace(runner: Runner) {
    const { x, y } = this.locate(runner.position);
    const { presence, energy } = runner;
    const natural = 10 * this.rig.scale;
    const { min, max } = this.faceSize;
    const radius =
      Math.min(max, Math.max(min, natural)) * presence * (0.85 + energy * 0.15);
    const halfWidth = Math.max(radius, runner.author.name.length * 3.6);
    this.taken.push({
      left: x - halfWidth,
      right: x + halfWidth,
      top: y - radius,
      // The name goes underneath.
      bottom: y + radius + 22,
    });
    return { x, y, radius };
  }

  private drawFace(
    { author, color, velocity, energy, presence }: Runner,
    { x, y, radius }: { x: number; y: number; radius: number },
    crowd: number,
  ) {
    const { context } = this;
    // Stretches along the way it's going, like anything soft and fast.
    const stretch = Math.min(0.14, velocity.length() * 0.0005);
    const heading = Math.atan2(-velocity.y, velocity.x);
    const hue = color.getStyle();

    context.save();
    context.globalAlpha = presence;
    context.translate(x, y);
    context.rotate(heading);
    context.scale(1 + stretch, 1 - stretch);
    context.rotate(
      -heading + Math.max(-0.3, Math.min(0.3, velocity.x * 0.0012)),
    );

    context.beginPath();
    context.arc(0, 0, radius, 0, Math.PI * 2);
    context.fillStyle = "#0a1020";
    context.fill();
    context.save();
    context.beginPath();
    context.arc(0, 0, radius * 0.88, 0, Math.PI * 2);
    context.clip();
    const image = this.getAvatar(author.avatarUrl);
    if (image) {
      context.drawImage(image, -radius, -radius, radius * 2, radius * 2);
    } else {
      context.fillStyle = hue;
      context.fillRect(-radius, -radius, radius * 2, radius * 2);
      context.fillStyle = "#0a1020";
      context.font = `750 ${radius * 0.78}px ${this.fontFamily}`;
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillText(getInitials(author.name), 0, radius * 0.05);
    }
    context.restore();
    context.beginPath();
    context.arc(0, 0, radius * 0.96, 0, Math.PI * 2);
    context.strokeStyle = energy > 0.3 ? "#fff" : hue;
    context.lineWidth = Math.max(1.5, radius * 0.08);
    context.stroke();
    context.restore();

    if (!this.areLabelsShown || crowd > 14) return;
    this.write(author.name, x, y + radius + 13, {
      size: 12,
      weight: 650,
      color: BRIGHT_COLOR,
      alpha: presence * (0.7 + energy * 0.3),
    });
  }

  /** An orb with a ring that shows what the whole repository is made of. */
  private drawRoot(root: Folder, shares: Share[]) {
    const total = shares.reduce((sum, { count }) => sum + count, 0);
    if (total === 0 || root.size < 0.02) return;
    const { context } = this;
    const { x, y } = this.locate(root.position);
    const radius =
      Math.max(MIN_ROOT_PIXELS, root.icon * this.rig.scale) * root.size;
    this.taken.push({
      left: x - radius,
      right: x + radius,
      top: y - radius,
      bottom: y + radius,
    });

    context.save();
    context.translate(x, y);
    context.scale(radius, radius);
    context.beginPath();
    context.arc(0, 0, 1.1, 0, Math.PI * 2);
    context.fillStyle = "#070b16";
    context.fill();

    context.lineWidth = 0.16;
    const present = shares.filter(({ count }) => count > 0);
    const gap = present.length > 1 ? 0.07 : 0;
    const circle = Math.PI * 2 - gap * present.length;
    let angle = -Math.PI / 2;
    for (const { color, count, isLit } of present) {
      const end = angle + (count / total) * circle;
      context.beginPath();
      context.arc(0, 0, 0.92, angle, end);
      context.strokeStyle = color;
      context.globalAlpha = isLit ? 1 : 0.2;
      context.stroke();
      angle = end + gap;
    }
    context.globalAlpha = 1;

    const light = context.createRadialGradient(-0.2, -0.25, 0, 0, 0, 0.72);
    light.addColorStop(0, "#fff");
    light.addColorStop(0.45, "#cfdcff");
    light.addColorStop(1, "#6f8ff0");
    context.beginPath();
    context.arc(0, 0, 0.7, 0, Math.PI * 2);
    context.fillStyle = light;
    context.fill();

    context.scale(0.036, 0.036);
    context.translate(-12, -12);
    context.strokeStyle = "#0a1020";
    context.fillStyle = "#0a1020";
    context.lineWidth = 2.6;
    context.stroke(this.rootBranch);
    for (const [budX, budY] of ROOT_BUDS) {
      context.beginPath();
      context.arc(budX, budY, 3, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
  }

  private drawHighlight() {
    const { highlight, context } = this;
    if (!highlight) return;
    const spot = this.locate(highlight.position);
    const reach = highlight instanceof Folder ? highlight.radius + 5 : 4;
    const radius =
      highlight instanceof Runner ? 24 : Math.max(9, reach * this.rig.scale);
    context.beginPath();
    context.arc(spot.x, spot.y, radius, 0, Math.PI * 2);
    context.strokeStyle = "rgba(244, 247, 255, 0.8)";
    context.lineWidth = 1.25;
    context.stroke();
  }

  /** Names as many things as fit, most important first. */
  private drawLabels({ tree, history }: Show, seconds: number) {
    const placed = new Set<File | Folder>();
    const { scale, size: screen, insets } = this.rig;
    const nearness = MathUtils.smoothstep(
      scale,
      NEAR_SCALE.min,
      NEAR_SCALE.max,
    );
    const folders = tree.folders
      .filter(({ parent, count }) => parent && count > 0)
      .toSorted((a, b) => b.count - a.count);
    const icons: Box[] = [];
    for (const { position, icon } of folders) {
      const { x, y } = this.locate(position);
      if (x < 0 || x > screen.width || y < 0 || y > screen.height) continue;
      // Names can touch an icon, just not hide it.
      const width = icon * scale * 0.6;
      const height = width * 0.6;
      icons.push({
        left: x - width,
        right: x + width,
        top: y - height,
        bottom: y + height,
      });
    }

    const place = (item: File | Folder, isForced = false) => {
      if (placed.has(item) || placed.size >= MAX_LABELS) return;
      const { x, y } = this.locate(item.position);
      // Names under the controls would be hard to read, and so would they.
      if (x < insets.left || x > screen.width - insets.right) return;
      if (y < insets.top || y > screen.height - insets.bottom) return;
      const isFolder = item instanceof Folder;
      const isMajor = isFolder && item.count > tree.fileCount * MAJOR_SHARE;
      const isBig = isFolder
        ? scale * (8 + Math.sqrt(item.count) * 4) > MIN_FOLDER_PIXELS || isMajor
        : scale * 2 > MIN_FILE_PIXELS;
      if (!isBig && !isForced) return;
      const reach = isFolder
        ? MathUtils.lerp(item.radius + 3, item.icon * 0.95, nearness)
        : 3;
      const size = isFolder
        ? 12 + Math.min(4, Math.sqrt(item.count) * 0.3)
        : 11;
      const labelY = y + reach * scale + size * 0.75;
      const name = item === tree.root ? history.name : item.name;
      const halfWidth = name.length * size * 0.29;
      const box = {
        left: x - halfWidth - 4,
        right: x + halfWidth + 4,
        top: labelY - size * 0.6,
        bottom: labelY + size * 0.6,
      };
      const isFree = (other: Box) => isApart(box, other);
      if (!isForced && !this.taken.every(isFree)) return;
      if (!isForced && !isMajor && !icons.every(isFree)) return;
      this.taken.push(box);
      placed.add(item);

      const before = this.shown.get(item) ?? 0;
      const alpha = Math.min(1, before + seconds * 5);
      this.shown.set(item, alpha);
      this.write(name, x, labelY, {
        size,
        weight: isFolder ? 600 : 500,
        color: isForced ? BRIGHT_COLOR : LABEL_COLOR,
        alpha: alpha * Math.min(1, item.size),
      });
    };

    const { highlight } = this;
    if (highlight && !(highlight instanceof Runner)) place(highlight, true);
    // Whatever has a label keeps it if it can.
    for (const item of this.shown.keys()) {
      if (item.size > 0.3) place(item);
    }
    for (const folder of folders) place(folder);
    for (const file of tree.files) {
      if (placed.size >= MAX_LABELS) break;
      if (file.isAlive) place(file);
    }
    for (const item of this.shown.keys()) {
      if (!placed.has(item)) this.shown.delete(item);
    }
  }

  private write(
    text: string,
    x: number,
    y: number,
    style: { size: number; weight: number; color: string; alpha: number },
  ) {
    const { context } = this;
    context.globalAlpha = style.alpha;
    context.font = `${style.weight} ${style.size}px ${this.fontFamily}`;
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.lineJoin = "round";
    context.lineWidth = 3.5;
    context.strokeStyle = SHADOW_COLOR;
    context.strokeText(text, x, y);
    context.fillStyle = style.color;
    context.fillText(text, x, y);
    context.globalAlpha = 1;
  }
}
