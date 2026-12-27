import { Vector2 } from "three";

import type { Folder } from "./tree";

export const SHAPES = ["tree", "star"] as const;
export type Shape = (typeof SHAPES)[number];

const SPRING = 9;
/** High enough that nothing swings back and forth. */
const DAMPING = 8;
const REPULSION = 60;
const COLLISION = 90;
/** Empty space around each folder, and along the branch to its parent. */
const MARGIN = 14;
const GAP = 32;
/** How strongly folders grow away from the root. */
const REACH = 26;
const MAX_REACH = 7;
/** How strongly everything in a tree grows toward the light. */
const LIFT = 45;
/** How strongly it is kept from hanging below the root. */
const GROUND = 12;
/** Toward the root, just enough to keep things together. */
const PULL = 0.22;
/** The angle that a tree's limbs fan out over, or less in a narrow space. */
const TREE_FAN = Math.PI * 0.94;
const MAX_SPEED = 600;
/** How fast branches turn to where they lead. */
const TURN_SPEED = 4;
/** How fast settled folders make way, compared to new ones. */
const SETTLED_PACE = 0.2;
/** Folders pushed around more gently than this stay where they are. */
const GRIP = 3;
/** Pairs of folders to compare per step. Huge trees take turns. */
const MAX_PAIRS = 220_000;

const away = new Vector2();
const outward = new Vector2();

/** How long a branch wants to be. Big limbs need long stems. */
export const getStemLength = (folder: Folder, parent: Folder) =>
  parent.radius + folder.radius + GAP + Math.sqrt(folder.count) * 6;

/** Lets folders push each other apart while their branches hold on. */
export class Physics {
  shape: Shape = "tree";
  /** Width over height of the space to fill. */
  aspect = 1;
  private turn = 0;

  /** `pace` is how freely settled folders move, up to 1. */
  step(folders: Folder[], seconds: number, pace = SETTLED_PACE) {
    this.aimLimbs(folders[0]);
    this.updatePushes(folders);

    for (const folder of folders) {
      const { parent, position, velocity, unrest } = folder;
      if (!parent) continue;
      const time = seconds * Math.max(pace, unrest);
      velocity.addScaledVector(folder.push, time);

      away.subVectors(position, parent.position);
      const length = away.length() || 1;
      const pull = (SPRING * (getStemLength(folder, parent) - length)) / length;
      velocity.addScaledVector(away, pull * time);

      if (parent.parent) {
        // Near the root, away from it could be any way.
        outward.copy(position).divideScalar(position.length() + 80);
        outward.add(parent.facing);
      } else {
        outward.copy(folder.aim).multiplyScalar(3);
      }
      const weight = Math.min(MAX_REACH, Math.sqrt(folder.count));
      velocity.addScaledVector(outward, ((REACH * (1.5 + weight)) / 2) * time);
      velocity.addScaledVector(position, -PULL * time);
      if (this.shape === "tree") {
        velocity.y += (LIFT + GROUND * Math.max(0, -position.y)) * time;
      }

      velocity
        .multiplyScalar(Math.exp(-DAMPING * time))
        .clampLength(0, MAX_SPEED);
      const slip = Math.max(0, 1 - GRIP / (velocity.length() || 1));
      // Whatever grows on a branch moves along with it.
      folder.shift.copy(parent.shift).addScaledVector(velocity, slip * time);
      position.add(folder.shift);

      away.subVectors(position, parent.position).normalize();
      const turn = 1 - Math.exp(-TURN_SPEED * seconds);
      folder.facing.lerp(away, turn).normalize();
    }
  }

  /** Points the branches of the root where this shape wants them. */
  aimLimbs(root: Folder) {
    // The oldest limb in the middle, the next ones on either side of it.
    const row: Folder[] = [];
    root.children.forEach((limb, index) => {
      if (limb.count === 0) return;
      if (index % 2 === 0) row.push(limb);
      else row.unshift(limb);
    });
    const getShare = ({ count }: Folder) => 2 + Math.min(12, Math.sqrt(count));
    const total = row.reduce((sum, limb) => sum + getShare(limb), 0);
    const fan =
      this.shape === "tree"
        ? TREE_FAN * Math.min(1, this.aspect) ** 0.9
        : Math.PI * 2;
    let angle = Math.PI / 2 + fan / 2;
    for (const limb of row) {
      const share = (getShare(limb) / total) * fan;
      limb.aim.set(Math.cos(angle - share / 2), Math.sin(angle - share / 2));
      angle -= share;
    }
  }

  private updatePushes(folders: Folder[]) {
    // Pushing harder one way makes it fill a wide or tall screen.
    const stretch = this.aspect ** 0.9;
    const { length } = folders;
    const count = Math.min(length, Math.ceil(MAX_PAIRS / length));
    for (let step = 0; step < count; step++) {
      this.turn = (this.turn + 1) % length;
      const folder = folders[this.turn];
      const { x, y } = folder.position;
      let pushX = 0;
      let pushY = 0;

      for (const other of folders) {
        if (other === folder) continue;
        // What grows on a folder follows it, not the other way around.
        const { parent } = other;
        const isOnIt = parent === folder || parent?.pushed === folder;
        other.pushed = isOnIt ? folder : null;
        if (isOnIt) continue;
        const dx = x - other.position.x;
        const dy = y - other.position.y;
        const distance = Math.sqrt(dx * dx + dy * dy) + 0.01;
        const reach = other.radius + MARGIN;
        const overlap = folder.radius + reach - distance;
        let force = (REPULSION * reach * reach) / (distance * distance + 200);
        if (overlap > 0) force += overlap * COLLISION;
        force /= distance;
        pushX += dx * force;
        pushY += dy * force;
      }
      folder.push.set(pushX * stretch, pushY / stretch);
    }
  }
}
