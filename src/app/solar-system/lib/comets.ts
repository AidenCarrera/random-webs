import { Color, Vector3 } from "three";

import { AimLine } from "./scenery";
import type { Sparks } from "./sparks";
import type { World } from "./world";

const MAX_COMETS = 12;
/** The strength of the star's pull. A circle at Earth takes 12 seconds. */
const PULL = 2500;
const PLANET_PULL = 3;
const FARTHEST = 260;
const STEP_SECONDS = 1 / 120;
const AIM_STEPS = 420;
const THROW_SPEED = 1.15;
const MAX_SPEED = 60;
/** Slower than a circle, so a tap makes a long loop around the star. */
const TAP_SPEED = 38;

const HEAD = new Color(0.75, 0.9, 1);
const TAIL = new Color(0.1, 0.23, 0.46);
const FIRE = new Color(1, 0.5, 0.18);

type Comet = { position: Vector3; velocity: Vector3 };

export type Crash = { world: World | null; position: Vector3 };

/** The speed from pulling back to a point, or from a tap in one place. */
function getThrow(position: Vector3, back: Vector3) {
  const velocity = position.clone().sub(back).multiplyScalar(THROW_SPEED);
  if (velocity.length() >= 1) return velocity.clampLength(0, MAX_SPEED);
  const speed = TAP_SPEED / Math.sqrt(Math.max(4, position.length()));
  return velocity.set(position.z, 0, -position.x).setLength(speed);
}

/** Comets that fall around the star, and into whatever is in their way. */
export class Comets {
  readonly line = new AimLine();
  private comets: Comet[] = [];
  private pull = new Vector3();

  constructor(
    private sparks: Sparks,
    private onCrash: (crash: Crash) => void,
  ) {}

  /** Pulls a comet back like a slingshot, and shows where it would go. */
  aim(position: Vector3, back: Vector3, starSize: number) {
    const velocity = getThrow(position, back);
    const comet = { position: position.clone(), velocity };
    const path = [position];
    for (let i = 0; i < AIM_STEPS; i++) {
      this.fall(comet, [], STEP_SECONDS);
      if (i % 6 === 0) path.push(comet.position.clone());
      const away = comet.position.length();
      if (away < starSize || away > FARTHEST) break;
    }
    this.line.show(path);
  }

  throw(position: Vector3, back: Vector3) {
    this.comets.push({ position, velocity: getThrow(position, back) });
    if (this.comets.length > MAX_COMETS) this.comets.shift();
  }

  /** Seconds go backward when time does. */
  update(seconds: number, worlds: World[], starSize: number) {
    const steps = Math.ceil(Math.abs(seconds) / STEP_SECONDS);
    this.comets = this.comets.filter((comet) => {
      for (let i = 0; i < steps; i++) {
        this.fall(comet, worlds, seconds / steps);
        const { position } = comet;
        const world = worlds.find(
          ({ group, radius }) => position.distanceTo(group.position) < radius,
        );
        if (world || position.length() < starSize) {
          this.crash({ world: world ?? null, position });
          return false;
        }
      }
      return comet.position.length() < FARTHEST;
    });
  }

  private fall(
    { position, velocity }: Comet,
    worlds: World[],
    seconds: number,
  ) {
    const { pull } = this;
    const away = Math.max(1.5, position.length());
    velocity.addScaledVector(position, (-PULL / away ** 3) * seconds);
    for (const { group, radius } of worlds) {
      pull.copy(group.position).sub(position);
      const gap = Math.max(radius, pull.length());
      const strength = (PLANET_PULL * radius ** 3) / gap ** 3;
      velocity.addScaledVector(pull, strength * seconds);
    }
    position.addScaledVector(velocity, seconds);
  }

  private crash({ world, position }: Crash) {
    this.sparks.explode(position, FIRE, world ? world.radius * 1.6 : 7, 160);
    this.onCrash({ world, position });
  }

  /** Draws each comet, and blows dust off it unless time stands still. */
  shed(seconds: number, isMoving: boolean) {
    const velocity = new Vector3();
    const count = isMoving ? Math.ceil(seconds * 240) : 0;
    for (const { position, velocity: motion } of this.comets) {
      const near = 24 / Math.max(8, position.length());
      this.sparks.add({
        position,
        velocity: isMoving ? motion : velocity,
        color: HEAD,
        size: 2.6,
        seconds: 0.09,
      });
      for (let i = 0; i < count; i++) {
        velocity
          .randomDirection()
          .multiplyScalar(0.7)
          .addScaledVector(
            position,
            ((6 + Math.random() * 5) * near) / position.length(),
          )
          .addScaledVector(motion, 0.35);
        this.sparks.add({
          position,
          velocity,
          color: TAIL,
          size: 0.6 + Math.random() * 1.2,
          seconds: 0.6 + Math.random() * 2 * near,
        });
      }
    }
  }
}
