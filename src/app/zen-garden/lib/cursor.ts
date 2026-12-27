import {
  BoxGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  RingGeometry,
  type BufferGeometry,
  type Material,
} from "three";

import { TINE_GAP, type Point } from "./garden";
import { barkPaint, join, part } from "./models/shapes";

/** Shows what would happen where: a rake, or a circle as wide as the brush. */
export type CursorShape = { kind: "rake" | "circle"; width: number } | null;

const wood = barkPaint("#7c5a3a", "#c59b6b");

function createRake(width: number): BufferGeometry {
  const tines = Math.round(width / TINE_GAP);
  return join(
    part(new BoxGeometry(width, 0.07, 0.09), wood, [0, 0.17, 0]),
    Array.from({ length: tines }, (_, tine) =>
      part(new CylinderGeometry(0.022, 0.01, 0.17, 6), wood, [
        (tine + 0.5 - tines / 2) * TINE_GAP,
        0.07,
        0,
      ]),
    ),
    part(
      new CylinderGeometry(0.03, 0.034, 3.1, 10),
      wood,
      [0, 1.02, 1.3],
      [1.0, 0, 0],
    ),
  );
}

export class Cursor {
  readonly group = new Group();
  private rake: Mesh;
  private circle: Mesh<RingGeometry, MeshBasicMaterial>;
  private shape: CursorShape = null;
  private rakeWidth = 0;
  private turn = 0;

  constructor(material: Material) {
    this.rake = new Mesh(undefined, material);
    this.circle = new Mesh(
      new RingGeometry(0.94, 1, 64).rotateX(-Math.PI / 2),
      new MeshBasicMaterial({
        color: "#ffffff",
        transparent: true,
        opacity: 0.75,
        depthTest: false,
      }),
    );
    this.circle.renderOrder = 3;
    this.group.add(this.rake, this.circle);
    this.group.visible = false;
  }

  setShape(shape: CursorShape) {
    if (shape?.kind === "rake" && shape.width !== this.rakeWidth) {
      this.rake.geometry.dispose();
      this.rake.geometry = createRake(shape.width);
      this.rakeWidth = shape.width;
    }
    this.shape = shape;
    this.rake.visible = shape?.kind === "rake";
    this.circle.visible = shape?.kind === "circle";
    if (shape) this.circle.scale.setScalar(shape.width / 2);
  }

  /** Follows the pointer, or hides without one. The handle leads the way. */
  move(point: Point | null) {
    this.group.visible = point !== null && this.shape !== null;
    if (!point) return;
    const [x, z] = point;
    const { position } = this.group;
    const [byX, byZ] = [x - position.x, z - position.z];
    if (Math.hypot(byX, byZ) > 0.02) {
      const wanted = Math.atan2(byX, byZ);
      const apart = Math.atan2(
        Math.sin(wanted - this.turn),
        Math.cos(wanted - this.turn),
      );
      this.turn += apart * 0.35;
      this.rake.rotation.y = this.turn;
    }
    position.set(x, 0.01, z);
  }
}
