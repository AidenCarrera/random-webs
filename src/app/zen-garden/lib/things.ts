import {
  Euler,
  Group,
  InstancedMesh,
  MathUtils,
  Matrix4,
  Quaternion,
  Vector3,
  type Material,
  type Raycaster,
} from "three";

import type { Garden, Item, Mark } from "./garden";
import type { Halo } from "./halo";
import { isAnimal, isStone, ITEMS } from "./items";
import { getFoot, getModel, type ModelKind } from "./models";
import { getPipe, getPose, getSwimReach, PIPE_SPOT } from "./poses";

const GROW_SECONDS = 0.75;
const LEAVE_SECONDS = 0.22;

type Thing = {
  item: Item;
  /** Seconds since it was placed. Below 0, it's still waiting to appear. */
  age: number;
  /** Seconds since it was dug up. Below 0, it's still here. */
  gone: number;
  /** Seconds since it was touched. */
  touched: number;
  /** How far it swims, and how far it could. */
  reach: number;
  room: number;
  isRoomKnown: boolean;
  knocks: number;
};

const easeOutBack = (part: number) =>
  1 + 2.2 * (part - 1) ** 3 + 1.2 * (part - 1) ** 2;

const getWaterMarks = (marks: Mark[]) =>
  marks.filter(({ kind }) => kind === "water" || kind === "smooth");

/** Everything that stands in the garden, with one mesh for each kind. */
export class Things {
  readonly group = new Group();
  private things = new Map<string, Thing>();
  private meshes = new Map<ModelKind, InstancedMesh>();
  private waterMarks: Mark[] = [];
  private time = 0;
  private hasChanged = true;

  constructor(
    private materials: { still: Material; animal: Material },
    private halo: Halo,
    private onKnock: () => void,
  ) {}

  show({ items, marks }: Garden) {
    const waterMarks = getWaterMarks(marks);
    const isSameWater =
      waterMarks.length === this.waterMarks.length &&
      waterMarks.at(-1) === this.waterMarks.at(-1);
    this.waterMarks = waterMarks;

    const added = items.filter(({ id }) => !this.things.has(id)).length;
    const kept = new Set<string>();
    for (const item of items) {
      kept.add(item.id);
      const thing = this.things.get(item.id);
      if (thing?.item === item && thing.gone < 0 && isSameWater) continue;

      if (thing) {
        thing.item = item;
        thing.isRoomKnown = false;
        if (thing.gone >= 0) Object.assign(thing, { age: 0, gone: -1 });
      } else {
        // A whole garden grows from the middle out.
        const wait = added > 3 ? Math.hypot(item.x, item.z) * 0.09 : 0;
        this.things.set(item.id, {
          item,
          age: -wait,
          gone: -1,
          touched: Infinity,
          reach: 0,
          room: 0,
          isRoomKnown: false,
          knocks: 0,
        });
      }
      this.hasChanged = true;
    }
    for (const [id, thing] of this.things) {
      if (!kept.has(id) && thing.gone < 0) thing.gone = 0;
    }
  }

  redraw() {
    this.hasChanged = true;
  }

  /** Makes something shiver, as if it had been touched. */
  touch(id: string) {
    const thing = this.things.get(id);
    if (thing) thing.touched = 0;
  }

  find(raycaster: Raycaster): Item | null {
    // Things move, and three would keep looking where they were at first.
    for (const mesh of this.meshes.values()) mesh.boundingSphere = null;
    const [hit] = raycaster.intersectObjects([...this.meshes.values()]);
    if (hit?.instanceId === undefined) return null;
    const kind = hit.object.name;
    const drawn = [...this.things.values()].filter(
      ({ item }) => item.kind === (kind === "pipe" ? "fountain" : kind),
    );
    const thing = drawn[hit.instanceId];
    return thing && thing.gone < 0 ? thing.item : null;
  }

  /** Returns whether shadows need to be drawn again. */
  update(seconds: number) {
    this.time += seconds;
    let isMoving = this.hasChanged;
    this.hasChanged = false;
    const counts = new Map<ModelKind, number>();

    const write = (kind: ModelKind, matrix: Matrix4) => {
      const count = counts.get(kind) ?? 0;
      this.getMesh(kind, count + 1).setMatrixAt(count, matrix);
      counts.set(kind, count + 1);
    };

    this.measureRoom();

    for (const [id, thing] of this.things) {
      thing.reach = MathUtils.damp(thing.reach, thing.room, 1.5, seconds);
      thing.age += seconds;
      thing.touched += seconds;
      if (thing.gone >= 0) thing.gone += seconds;
      if (thing.gone > LEAVE_SECONDS) {
        this.things.delete(id);
        this.hasChanged = true;
        continue;
      }
      isMoving ||=
        thing.gone >= 0 ||
        (thing.age < GROW_SECONDS + 0.1 && thing.age > 0) ||
        thing.touched < 1 ||
        isAnimal(thing.item.kind);

      const matrix = this.getMatrix(thing);
      write(thing.item.kind, matrix);
      if (thing.item.kind === "fountain") {
        const { lean, knocks } = getPipe(thing.item, this.time);
        if (knocks > thing.knocks && thing.knocks > 0) this.onKnock();
        thing.knocks = knocks;
        write(
          "pipe",
          matrix.multiply(
            new Matrix4().makeRotationZ(lean).setPosition(PIPE_SPOT),
          ),
        );
      }
    }

    for (const [kind, mesh] of this.meshes) {
      mesh.count = counts.get(kind) ?? 0;
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
    }
    if (isMoving) this.drawHalo();
    return isMoving;
  }

  /** Only looks at a few swimmers at a time, because it's slow in big ponds. */
  private measureRoom() {
    const waiting = [...this.things.values()].filter(
      ({ item, isRoomKnown }) =>
        !isRoomKnown && ITEMS[item.kind].floats && isAnimal(item.kind),
    );
    for (const thing of waiting.slice(0, 3)) {
      thing.room = getSwimReach(this.waterMarks, thing.item);
      thing.isRoomKnown = true;
    }
  }

  private getMatrix({ item, age, gone, touched, reach }: Thing) {
    const pose = getPose(item, this.time, reach);
    const part = MathUtils.clamp(age / GROW_SECONDS, 0, 1);
    const leaving = gone < 0 ? 1 : 1 - gone / LEAVE_SECONDS;
    const shiver =
      touched < 1 ? Math.sin(touched * 22) * (1 - touched) ** 2 * 0.09 : 0;

    let size = item.size * easeOutBack(part) * leaving;
    let { y } = pose;
    if (isStone(item.kind)) {
      size = item.size * leaving * Math.min(part * 4, 1);
      y += (1 - Math.min(part * 1.7, 1)) ** 2 * 1.1;
    }
    return new Matrix4().compose(
      new Vector3(pose.x, y, pose.z),
      new Quaternion().setFromEuler(
        new Euler(shiver * 0.6, pose.turn, shiver, "YXZ"),
      ),
      new Vector3().setScalar(Math.max(size, 0.0001)),
    );
  }

  private getMesh(kind: ModelKind, count: number) {
    const mesh = this.meshes.get(kind);
    if (mesh && mesh.instanceMatrix.count >= count) return mesh;

    const larger = new InstancedMesh(
      getModel(kind),
      kind !== "pipe" && isAnimal(kind)
        ? this.materials.animal
        : this.materials.still,
      count * 2 + 6,
    );
    larger.name = kind;
    larger.castShadow = larger.receiveShadow = true;
    larger.frustumCulled = false;
    if (mesh) {
      larger.instanceMatrix.array.set(mesh.instanceMatrix.array);
      this.group.remove(mesh);
      mesh.dispose();
    }
    this.meshes.set(kind, larger);
    this.group.add(larger);
    return larger;
  }

  private drawHalo() {
    this.halo.draw(
      [...this.things.values()].map(({ item, age, gone, reach }) => {
        const { x, y, z } = getPose(item, this.time, reach);
        const isThere = gone < 0 ? MathUtils.clamp(age * 3, 0, 1) : 0;
        return {
          x,
          z,
          foot: y < 0.4 ? getFoot(item.kind) * item.size * isThere : 0,
          lamp: ITEMS[item.kind].isLamp ? item.size * isThere : 0,
        };
      }),
    );
  }
}
