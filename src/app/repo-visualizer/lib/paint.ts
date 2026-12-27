import { Color } from "three";

import { FILE_TYPES } from "./file-types";
import type { Show } from "./show";
import type { File, Folder } from "./tree";

export const PAINTS = ["type", "age", "person"] as const;
export type PaintBy = (typeof PAINTS)[number];

const TYPE_COLORS = FILE_TYPES.map(({ color }) => new Color(color));
/** From untouched for ages to touched just now. */
export const AGE_GRADIENT = [
  "#28407f",
  "#5b4bc4",
  "#c04fc0",
  "#ff6b7a",
  "#ffb45e",
  "#fff1c4",
];
const AGE_COLORS = AGE_GRADIENT.map((color) => new Color(color));
const DIM = 0.1;

const wanted = new Color();
const mixed = new Color();

/** A part of all files that share a color. */
export type Share = { color: string; count: number; isLit: boolean };

/** Colors the files, and can put a spotlight on some of them. */
export class Paint {
  by: PaintBy = "type";
  /** A file type's index or an author's id. Null lights everything. */
  spotlight: number | string | null = null;

  update({ tree, runners, summary }: Show, seconds: number) {
    const share = 1 - Math.exp(-6 * seconds);
    for (const file of tree.files) {
      this.pick(file, summary.cursor, runners);
      if (!this.isLit(file)) wanted.multiplyScalar(DIM);
      if (file.size < 0.1 && file.isAlive) file.color.copy(wanted);
      else file.color.lerp(wanted, share);
    }
    this.mix(tree.root);
  }

  /** What the files are made of, in the colors they have now. */
  getShares({ tree, runners, summary }: Show): Share[] {
    const { by, spotlight } = this;
    const isLit = (id: number | string) =>
      spotlight === null || spotlight === id;
    if (by === "type") {
      return FILE_TYPES.map(({ color }, type) => ({
        color,
        count: summary.typeCounts[type],
        isLit: isLit(type),
      }));
    }
    if (by === "person") {
      return [...runners.values()].map(({ author, color }) => ({
        color: color.getStyle(),
        count: summary.authorCounts.get(author.id) ?? 0,
        isLit: isLit(author.id),
      }));
    }
    const shares = AGE_GRADIENT.map((color) => ({
      color,
      count: 0,
      isLit: true,
    }));
    for (const file of tree.files) {
      if (!file.isAlive) continue;
      const freshness = this.getFreshness(file, summary.cursor);
      shares[Math.round(freshness * (shares.length - 1))].count++;
    }
    return shares;
  }

  /** Gives each branch the average color of what grows on it. */
  private mix(folder: Folder) {
    if (folder.size === 0) return;
    const total = new Color(0);
    for (const file of folder.files) total.add(file.color);
    for (const child of folder.children) {
      this.mix(child);
      if (child.count > 0)
        total.add(mixed.copy(child.color).multiplyScalar(child.count));
    }
    if (folder.count > 0)
      folder.color.copy(total.multiplyScalar(1 / folder.count));
  }

  /** 0 when old to 1 when new. Recent changes get most of the range. */
  private getFreshness(file: File, cursor: number) {
    const age = (cursor - 1 - file.touched) / Math.max(12, cursor);
    return (1 - Math.min(1, Math.max(0, age))) ** 3;
  }

  private pick(file: File, cursor: number, runners: Show["runners"]) {
    const freshness = this.getFreshness(file, cursor);
    if (this.by === "age") {
      const place = freshness * (AGE_COLORS.length - 1);
      const index = Math.min(AGE_COLORS.length - 2, Math.floor(place));
      wanted.lerpColors(
        AGE_COLORS[index],
        AGE_COLORS[index + 1],
        place - index,
      );
      return;
    }
    const runner = this.by === "person" && runners.get(file.author?.id ?? "");
    wanted
      .copy(runner ? runner.color : TYPE_COLORS[file.type])
      .multiplyScalar(0.8 + 0.3 * freshness);
  }

  private isLit(file: File) {
    const { spotlight } = this;
    return (
      spotlight === null ||
      spotlight === file.type ||
      spotlight === file.author?.id
    );
  }
}
