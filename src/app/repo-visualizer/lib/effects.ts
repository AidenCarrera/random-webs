import { Color, Vector2 } from "three";

import type { Change } from "./history";
import type { Runner } from "./runner";
import type { File } from "./tree";

export const CHANGE_COLORS: Record<Change["kind"], Color> = {
  added: new Color("#4ade80"),
  modified: new Color("#facc15"),
  removed: new Color("#fb7185"),
  moved: new Color("#7dd3fc"),
};

const BEAM_SECONDS = 0.45;
const RING_SECONDS = 0.9;
const MAX_SPARKS = 2400;
const MAX_BEAMS = 400;
const MAX_RINGS = 60;

/** A moment that fades. `life` goes from 1 to 0. */
type Fading = { life: number; color: Color };

type Beam = Fading & { runner: Runner; file: File };
type Ring = Fading & { file: File };
type Spark = Fading & {
  position: Vector2;
  velocity: Vector2;
  seconds: number;
};

/** The light that flies around when files change. */
export class Effects {
  beams: Beam[] = [];
  rings: Ring[] = [];
  sparks: Spark[] = [];

  clear() {
    this.beams = [];
    this.rings = [];
    this.sparks = [];
  }

  touch(file: File, kind: Change["kind"], runner: Runner) {
    const color = CHANGE_COLORS[kind];
    this.beams.push({ life: 1, color, runner, file });
    if (this.rings.length < MAX_RINGS) {
      this.rings.push({ life: 1, color, file });
    }
    // Fewer each when there are many, or a big commit is just noise.
    const share = 1 - this.sparks.length / MAX_SPARKS;
    const count = Math.round((kind === "modified" ? 7 : 12) * share);
    for (let index = 0; index < count; index++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 8 + Math.random() * 44;
      const velocity = new Vector2(
        Math.cos(angle) * speed,
        Math.sin(angle) * speed,
      );
      this.sparks.push({
        life: 1,
        color,
        position: file.position.clone(),
        velocity,
        seconds: 0.5 + Math.random() * 0.9,
      });
    }
    if (this.beams.length > MAX_BEAMS) this.beams.shift();
  }

  update(seconds: number) {
    for (const beam of this.beams) beam.life -= seconds / BEAM_SECONDS;
    for (const ring of this.rings) ring.life -= seconds / RING_SECONDS;
    const drag = Math.exp(-3.2 * seconds);
    for (const spark of this.sparks) {
      spark.life -= seconds / spark.seconds;
      spark.velocity.multiplyScalar(drag);
      spark.position.addScaledVector(spark.velocity, seconds);
    }
    const isAlive = ({ life }: Fading) => life > 0;
    this.beams = this.beams.filter(isAlive);
    this.rings = this.rings.filter(isAlive);
    this.sparks = this.sparks.filter(isAlive);
  }
}
