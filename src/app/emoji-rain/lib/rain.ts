import { Pile } from "./pile";

const DROPS_PER_SECOND = 180;
/** The width that gets all those drops. Narrower screens get their share. */
const FULL_WIDTH = 1440;
const SLOWEST = 120;
const FASTEST = 360;
const WIND = 320;
/** How soon a drop falls normally again after a bounce. */
const RECOVERY = 2.2;
const BOUNCE = 0.55;
/** How gently a drop turns when nothing has hit it. */
const TUMBLE = 0.8;
/** How soon the spin from a bounce wears off. */
const SPIN_FRICTION = 1.5;
/** How fast the umbrella has to hit a drop to really whip it around. */
const WHACK = 300;

export type Weather = {
  /** From 0 to 1. */
  amount: number;
  /** 1 is normal. */
  speed: number;
  /** From -1, blowing left, to 1. */
  wind: number;
  isPiling: boolean;
};

export type Drop = {
  emoji: string;
  size: number;
  /** How fast it falls when nothing is in the way. */
  fall: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  spin: number;
};

export type Umbrella = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
};

const between = (min: number, max: number) => min + Math.random() * (max - min);
const pick = <T>(items: T[]) => items[Math.floor(Math.random() * items.length)];
/** Emojis are a bit smaller than the square they're drawn in. */
const getRadius = (drop: Drop) => drop.size * 0.42;

export class Rain {
  drops: Drop[] = [];
  private width = 0;
  private height = 0;
  private pile = new Pile(0);
  /** Drops that are owed, including the fraction of the next one. */
  private due = 0;

  /** How much of the screen has filled up, from 0 to 1. */
  get fullness() {
    return this.pile.averageHeight / this.height;
  }

  resize(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.clearPile();
  }

  clearPile() {
    this.pile = new Pile(this.width);
  }

  /** Moves everything along, and returns the drops that joined the pile. */
  step(
    seconds: number,
    emojis: string[][],
    weather: Weather,
    umbrella: Umbrella,
  ) {
    const recovery = 1 - Math.exp(-RECOVERY * weather.speed * seconds);
    const grip = Math.exp(-SPIN_FRICTION * weather.speed * seconds);
    const wind = weather.wind * WIND * weather.speed;
    const landed: Drop[] = [];

    this.addDrops(seconds, emojis, weather);
    this.drops = this.drops.filter((drop) => {
      drop.vx += (wind - drop.vx) * recovery;
      drop.vy += (drop.fall * weather.speed - drop.vy) * recovery;
      drop.x += drop.vx * seconds;
      drop.y += drop.vy * seconds;
      if (Math.abs(drop.spin) > TUMBLE) drop.spin *= grip;
      drop.angle += drop.spin * seconds;
      bounce(drop, umbrella);

      if (weather.isPiling && this.land(drop)) {
        landed.push(drop);
        return false;
      }
      return drop.y < this.height + drop.size;
    });
    return landed;
  }

  /** Each group of emojis gets an equal share of the rain. */
  private addDrops(seconds: number, emojis: string[][], weather: Weather) {
    const { amount, speed, wind } = weather;
    // Slanted rain has to start further to the side to reach the far corner.
    const slant = (wind * WIND * this.height) / ((SLOWEST + FASTEST) / 2);
    const span = this.width + Math.abs(slant);
    this.due +=
      amount * DROPS_PER_SECOND * speed * (span / FULL_WIDTH) * seconds;

    for (; this.due >= 1; this.due--) {
      // The bigger ones look closer, so they also fall faster.
      const closeness = Math.random();
      const fall = SLOWEST + (FASTEST - SLOWEST) * closeness;
      const size = 26 + 22 * closeness;
      this.drops.push({
        emoji: pick(pick(emojis)),
        size,
        fall,
        x: Math.random() * span - Math.max(0, slant),
        y: -size,
        vx: wind * WIND * speed,
        vy: fall * speed,
        angle: between(-0.4, 0.4),
        spin: between(-TUMBLE, TUMBLE),
      });
    }
  }

  private land(drop: Drop) {
    if (drop.x < 0 || drop.x > this.width) return false;
    const radius = getRadius(drop);
    const depth = this.pile.getRest(drop.x, radius) - (this.height - drop.y);
    // The wind can blow one in from the side below the surface. It stays buried.
    if (depth < 0 || depth > drop.size * 2) return false;

    const { x, rest } = this.pile.add(drop.x, radius);
    drop.x = x;
    drop.y = this.height - rest;
    return true;
  }
}

/** Off the top half of a circle. The bottom half is open. */
function bounce(drop: Drop, umbrella: Umbrella) {
  const dx = drop.x - umbrella.x;
  const dy = drop.y - umbrella.y;
  const reach = umbrella.radius + getRadius(drop);
  const distance = Math.hypot(dx, dy);
  if (umbrella.radius < 1 || dy > 0 || distance >= reach) return;

  const nx = dx / distance;
  const ny = dy / distance;
  drop.x = umbrella.x + nx * reach;
  drop.y = umbrella.y + ny * reach;

  const approach = (drop.vx - umbrella.vx) * nx + (drop.vy - umbrella.vy) * ny;
  if (approach >= 0) return;
  drop.vx -= (1 + BOUNCE) * approach * nx;
  drop.vy -= (1 + BOUNCE) * approach * ny;

  const push = umbrella.vx * nx + umbrella.vy * ny;
  const whip = Math.max(0, push - WHACK) / 10;
  const spin = drop.vx / 30 + Math.sign(drop.vx) * whip;
  // A soft bounce doesn't stop one that's already whirling.
  if (Math.abs(spin) > Math.abs(drop.spin)) drop.spin = spin;
}
