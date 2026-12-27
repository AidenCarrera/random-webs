import type { BufferGeometry } from "three";

import type { ItemKind } from "../items";
import * as animals from "./animals";
import * as objects from "./objects";
import * as plants from "./plants";
import * as stones from "./stones";
import * as trees from "./trees";

/** The bamboo fountain comes in two parts, because its pipe moves. */
export type ModelKind = ItemKind | "pipe";

const MODELS: Record<ModelKind, () => BufferGeometry> = {
  ...trees,
  ...plants,
  ...stones,
  ...objects,
  ...animals,
};

const built = new Map<ModelKind, BufferGeometry>();

/** Models take a moment to build, so each one is only built once. */
export function getModel(kind: ModelKind) {
  let model = built.get(kind);
  if (!model) {
    model = MODELS[kind]();
    model.computeBoundingBox();
    model.computeBoundingSphere();
    built.set(kind, model);
  }
  return model;
}

const feet = new Map<ItemKind, number>();

/** How far something reaches where it touches the ground. */
export function getFoot(kind: ItemKind) {
  let foot = feet.get(kind);
  if (foot === undefined) {
    foot = 0;
    const positions = getModel(kind).getAttribute("position");
    for (let index = 0; index < positions.count; index += 1) {
      if (positions.getY(index) > 0.14) continue;
      foot = Math.max(
        foot,
        Math.hypot(positions.getX(index), positions.getZ(index)),
      );
    }
    feet.set(kind, foot);
  }
  return foot;
}
