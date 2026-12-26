import { MathUtils, Vector2 } from "three";

import { Runner } from "./runner";
import type { Folder } from "./tree";

const MIN_ZOOM = 0.4;
const MAX_ZOOM = 14;
const ZOOM_SPEED = 14;
/** How many units fit from top to bottom up close, before any zooming. */
const CLOSE_VIEW = 120;
const RIDE_SPEED = 2.6;
const SPEED = 1.8;
/** Room for labels around the tree, in pixels. */
const PADDING = 36;

/** Pixels along each side that the controls cover. */
export type Insets = {
  top: number;
  right: number;
  bottom: number;
  left: number;
};
export type Size = { width: number; height: number };

const { clamp, damp } = MathUtils;
const wanted = new Vector2();

const isInside = (folder: Folder | null, ancestor: Folder): boolean =>
  folder !== null && (folder === ancestor || isInside(folder.parent, ancestor));

/** A flat view that keeps its subject in frame and can be moved by hand. */
export class CameraRig {
  /** What to look at, or null for the whole tree. */
  subject: Folder | Runner | null = null;
  /** The spot in the middle of the screen. */
  readonly middle = new Vector2();

  private readonly target = new Vector2();
  private readonly pan = new Vector2();
  /** The scale that fits the subject, before any zooming by hand. */
  private fitScale = 3;
  private zoom = 1;
  /** The rest of a zoom that is still under way, and what it's toward. */
  private zooming = { factor: 1, x: 0, y: 0 };
  size: Size = { width: 1, height: 1 };
  insets: Insets = { top: 0, right: 0, bottom: 0, left: 0 };

  /** In pixels per unit. */
  get scale() {
    return this.fitScale * this.zoom;
  }

  resize(size: Size, insets: Insets) {
    this.size = size;
    this.insets = insets;
  }

  /** Width over height of the space there is for the tree. */
  get openAspect() {
    const { width, height } = this.openSize;
    return width / height;
  }

  private get openSize() {
    const { width, height } = this.size;
    const { top, right, bottom, left } = this.insets;
    return {
      width: Math.max(80, width - left - right - PADDING * 2),
      height: Math.max(80, height - top - bottom - PADDING * 2),
    };
  }

  /** Heads for a subject, from whatever is on screen now. */
  focus(subject: Folder | Runner | null) {
    this.subject = subject;
    this.target.add(this.pan);
    this.pan.set(0, 0);
    this.fitScale *= this.zoom;
    this.zoom = 1;
    this.zooming.factor = 1;
  }

  slide(x: number, y: number) {
    this.pan.x -= x / this.scale;
    this.pan.y += y / this.scale;
  }

  /** Zooms toward a point, in pixels from the middle of the open part. */
  zoomBy(factor: number, x = 0, y = 0) {
    const wantedZoom = this.zoom * this.zooming.factor * factor;
    const zoom = clamp(wantedZoom, MIN_ZOOM, MAX_ZOOM);
    this.zooming = { factor: zoom / this.zoom, x, y };
  }

  private continueZoom(seconds: number) {
    const { factor, x, y } = this.zooming;
    const step = factor ** (1 - Math.exp(-ZOOM_SPEED * seconds));
    this.zooming.factor /= step;
    // What is under the pointer stays there.
    this.slide(-x, -y);
    this.zoom *= step;
    this.slide(x, y);
  }

  update(seconds: number, folders: Folder[]) {
    this.continueZoom(seconds);
    const scale = this.frame(folders);
    const speed = this.subject instanceof Runner ? RIDE_SPEED : SPEED;
    this.target.lerp(wanted, 1 - Math.exp(-speed * seconds));
    this.fitScale = damp(this.fitScale, scale, speed, seconds);

    // Centers the picture in the part nothing covers.
    const { top, right, bottom, left } = this.insets;
    this.middle.copy(this.target).add(this.pan);
    this.middle.x += (right - left) / 2 / this.scale;
    this.middle.y -= (bottom - top) / 2 / this.scale;
  }

  /** Skips straight to where the camera is heading. */
  settle(folders: Folder[]) {
    this.update(1e3, folders);
  }

  /** Sets `wanted` to the middle of the subject and returns its scale. */
  private frame(folders: Folder[]): number {
    const { subject } = this;
    const closest = this.size.height / CLOSE_VIEW;
    if (subject instanceof Runner) {
      wanted.copy(subject.position);
      return closest;
    }
    const visible = folders.filter(
      (folder) => folder.count > 0 && (!subject || isInside(folder, subject)),
    );
    if (visible.length === 0) {
      wanted.copy(subject?.position ?? wanted.set(0, 0));
      return closest;
    }

    let [minX, maxX, minY, maxY] = [Infinity, -Infinity, Infinity, -Infinity];
    for (const { position, radius } of visible) {
      minX = Math.min(minX, position.x - radius);
      maxX = Math.max(maxX, position.x + radius);
      minY = Math.min(minY, position.y - radius);
      maxY = Math.max(maxY, position.y + radius);
    }
    wanted.set((minX + maxX) / 2, (minY + maxY) / 2);
    const { width, height } = this.openSize;
    // A lone folder can have no size at all.
    return Math.min(
      closest,
      width / Math.max(1, maxX - minX),
      height / Math.max(1, maxY - minY),
    );
  }
}
