import type { Button } from "../buttons";
import { drawHint } from "../hints";
import { HEIGHT, INK, WIDTH, type Lcd } from "../lcd";
import type { Pet } from "../pet";
import { drawPet } from "../pet-picture";
import { STAR } from "../sprites";
import type { Game, Play } from "./game";

const MIDDLE = WIDTH / 2;
const TABLE = { left: MIDDLE - 53, right: MIDDLE + 53, top: 4 };
const CORNER = 26;

const STEP_SECONDS = 1 / 300;
const GRAVITY = 125;
const MAX_SPEED = 270;
const BALL_RADIUS = 3;
const MAX_BALLS = 3;
const LIVES = 3;

const FLIPPER_LENGTH = 21;
const FLIPPER_RADIUS = 2.5;
const FLIPPER_SPEED = 17;
const RESTING_ANGLE = 0.5;
const RAISED_ANGLE = -0.5;

const SERVE_SECONDS = 0.8;
const STUCK_SECONDS = 2.5;
const END_SECONDS = 0.8;

/** The buttons of the two flippers. */
const SIDES: Button[] = ["LEFT", "RIGHT"];

type Point = { x: number; y: number };
type Ball = Point & {
  vx: number;
  vy: number;
  still: number;
};
type Wall = { from: Point; to: Point; bounce: number; isSling?: boolean };
type Bumper = Point & { radius: number; kick: number; hit: number };
type Flipper = {
  pivot: Point;
  /** 1 points to the right, and -1 to the left. */
  side: 1 | -1;
  angle: number;
  speed: number;
  isRaised: boolean;
};

const LEFT_PIVOT = { x: MIDDLE - 29, y: 119 };
const RIGHT_PIVOT = { x: MIDDLE + 29, y: 119 };
const STARS: Point[] = [
  { x: MIDDLE - 35, y: 26 },
  { x: MIDDLE, y: 13 },
  { x: MIDDLE + 35, y: 26 },
  { x: MIDDLE - 45, y: 74 },
  { x: MIDDLE + 45, y: 74 },
  { x: MIDDLE, y: 98 },
];

function createWalls(): Wall[] {
  const { left, right, top } = TABLE;
  const outline: Point[] = [{ x: left, y: 100 }];
  for (let step = 0; step <= 6; step++) {
    const angle = Math.PI + (step / 6) * (Math.PI / 2);
    outline.push({
      x: left + CORNER + Math.cos(angle) * CORNER,
      y: top + CORNER + Math.sin(angle) * CORNER,
    });
  }
  const mirrored = outline.map(({ x, y }) => ({ x: left + right - x, y }));
  outline.push(...mirrored.reverse());

  const walls = outline.slice(1).map((to, index): Wall => {
    return { from: outline[index], to, bounce: 0.55 };
  });
  walls.push(
    { from: { x: left, y: 100 }, to: LEFT_PIVOT, bounce: 0.3 },
    { from: { x: right, y: 100 }, to: RIGHT_PIVOT, bounce: 0.3 },
  );
  return walls;
}

/** Low triangles that throw the ball back into the middle. */
const SLINGS: Point[][] = [-1, 1].map((side) => [
  { x: MIDDLE + side * 38, y: 82 },
  { x: MIDDLE + side * 38, y: 93 },
  { x: MIDDLE + side * 27, y: 101 },
]);

const WALLS: Wall[] = [
  ...createWalls(),
  ...SLINGS.flatMap(([top, corner, tip]): Wall[] => [
    { from: top, to: corner, bounce: 0.4 },
    { from: corner, to: tip, bounce: 0.4 },
    { from: tip, to: top, bounce: 0.4, isSling: true },
  ]),
];

function getNearest({ x, y }: Point, from: Point, to: Point): Point {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const share = ((x - from.x) * dx + (y - from.y) * dy) / (dx * dx + dy * dy);
  const place = Math.min(1, Math.max(0, share));
  return { x: from.x + dx * place, y: from.y + dy * place };
}

const getTip = ({ pivot, side, angle }: Flipper): Point => ({
  x: pivot.x + Math.cos(angle) * FLIPPER_LENGTH * side,
  y: pivot.y + Math.sin(angle) * FLIPPER_LENGTH,
});

export class Pinball implements Game {
  score = 0;
  isOver = false;
  lives = LIVES;
  /** Goes up whenever all stars are collected, together with a second ball. */
  multiplier = 1;
  balls: Ball[] = [];
  flippers: Flipper[] = [
    {
      pivot: LEFT_PIVOT,
      side: 1,
      angle: RESTING_ANGLE,
      speed: 0,
      isRaised: false,
    },
    {
      pivot: RIGHT_PIVOT,
      side: -1,
      angle: RESTING_ANGLE,
      speed: 0,
      isRaised: false,
    },
  ];

  private bumpers: Bumper[] = [
    { x: MIDDLE, y: 47, radius: 13.5, kick: 150, hit: 0 },
    { x: MIDDLE - 32, y: 59, radius: 6.5, kick: 135, hit: 0 },
    { x: MIDDLE + 32, y: 59, radius: 6.5, kick: 135, hit: 0 },
  ];
  private hasStar = STARS.map(() => true);
  private slingHits = [0, 0];
  private serveIn = SERVE_SECONDS;
  private hasFlipped = [false, false];
  private leftover = 0;
  private time = 0;
  private endedFor: number | null = null;

  constructor(
    private pet: Pet,
    private play: Play,
  ) {}

  press(button: Button) {
    const index = SIDES.indexOf(button);
    if (index < 0) return;
    if (!this.flippers[index].isRaised) this.play("flip");
    this.flippers[index].isRaised = true;
    this.hasFlipped[index] = true;
  }

  release(button: Button) {
    const index = SIDES.indexOf(button);
    if (index >= 0) this.flippers[index].isRaised = false;
  }

  shake(strength: number) {
    for (const ball of this.balls) ball.vx += strength * 50;
  }

  private addPoints(points: number) {
    this.score += points * this.multiplier;
  }

  private serve() {
    const vx = (Math.random() < 0.5 ? -1 : 1) * (35 + Math.random() * 40);
    const x = MIDDLE + Math.sign(vx) * 8;
    this.balls.push({ x, y: 14, vx, vy: 0, still: 0 });
  }

  update(seconds: number) {
    this.time += seconds;
    for (const bumper of this.bumpers)
      bumper.hit = Math.max(0, bumper.hit - seconds);
    this.slingHits = this.slingHits.map((hit) => Math.max(0, hit - seconds));

    if (this.endedFor !== null) {
      this.endedFor += seconds;
      this.isOver = this.endedFor > END_SECONDS;
      return;
    }
    if (this.balls.length === 0) {
      this.serveIn -= seconds;
      if (this.serveIn <= 0) this.serve();
    }

    this.leftover += seconds;
    while (this.leftover >= STEP_SECONDS) {
      this.leftover -= STEP_SECONDS;
      for (const flipper of this.flippers) this.turn(flipper);
      for (const ball of this.balls) this.move(ball);
    }

    // ponytail: balls pass through each other, collide them if it ever shows.
    if (this.balls.length === 0) return;
    this.balls = this.balls.filter(({ y }) => y <= HEIGHT + 8);
    if (this.balls.length > 0) return;
    this.serveIn = SERVE_SECONDS;
    this.lives--;
    this.play(this.lives > 0 ? "miss" : "gone");
    if (this.lives === 0) this.endedFor = 0;
  }

  private turn(flipper: Flipper) {
    const goal = flipper.isRaised ? RAISED_ANGLE : RESTING_ANGLE;
    const step = FLIPPER_SPEED * STEP_SECONDS;
    const before = flipper.angle;
    flipper.angle += Math.min(step, Math.max(-step, goal - before));
    flipper.speed = (flipper.angle - before) / STEP_SECONDS;
  }

  private move(ball: Ball) {
    ball.vy += GRAVITY * STEP_SECONDS;
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed > MAX_SPEED) {
      ball.vx *= MAX_SPEED / speed;
      ball.vy *= MAX_SPEED / speed;
    }
    ball.x += ball.vx * STEP_SECONDS;
    ball.y += ball.vy * STEP_SECONDS;

    WALLS.forEach((wall) => {
      const nearest = getNearest(ball, wall.from, wall.to);
      const impact = this.bounce(ball, nearest, BALL_RADIUS, wall.bounce);
      if (!wall.isSling || impact < 12) return;
      this.kick(ball, nearest, 125);
      this.slingHits[ball.x < MIDDLE ? 0 : 1] = 0.12;
      this.addPoints(5);
      this.play("bump", 0.75);
    });

    this.bumpers.forEach((bumper, index) => {
      const distance = Math.hypot(ball.x - bumper.x, ball.y - bumper.y);
      if (distance > bumper.radius + BALL_RADIUS) return;
      this.bounce(ball, bumper, bumper.radius + BALL_RADIUS, 0.6);
      this.kick(ball, bumper, bumper.kick);
      bumper.hit = index === 0 ? 0.35 : 0.12;
      this.addPoints(index === 0 ? 20 : 10);
      this.play("bump", index === 0 ? 1.2 : 1);
    });

    for (const flipper of this.flippers) this.hitFlipper(ball, flipper);
    this.collect(ball);

    // A ball that found a place to rest gets a push.
    const isHeld = this.flippers.some(({ isRaised }) => isRaised);
    ball.still = !isHeld && speed < 6 ? ball.still + STEP_SECONDS : 0;
    if (ball.still > STUCK_SECONDS) {
      ball.vx = (Math.random() - 0.5) * 120;
      ball.vy = -90;
      ball.still = 0;
    }
  }

  /** Pushes the ball out, and returns how hard it hit. */
  private bounce(ball: Ball, from: Point, radius: number, bounce: number) {
    const dx = ball.x - from.x;
    const dy = ball.y - from.y;
    const distance = Math.hypot(dx, dy) || 0.001;
    if (distance >= radius) return 0;
    const nx = dx / distance;
    const ny = dy / distance;
    ball.x = from.x + nx * radius;
    ball.y = from.y + ny * radius;
    const impact = -(ball.vx * nx + ball.vy * ny);
    if (impact <= 0) return 0;
    ball.vx += nx * impact * (1 + bounce);
    ball.vy += ny * impact * (1 + bounce);
    return impact;
  }

  /** Makes sure that a ball leaves with at least this speed. */
  private kick(ball: Ball, from: Point, speed: number) {
    const dx = ball.x - from.x;
    const dy = ball.y - from.y;
    const distance = Math.hypot(dx, dy) || 0.001;
    const away = (ball.vx * dx + ball.vy * dy) / distance;
    const missing = Math.max(0, speed - away);
    ball.vx += (dx / distance) * missing;
    ball.vy += (dy / distance) * missing;
  }

  private hitFlipper(ball: Ball, flipper: Flipper) {
    const nearest = getNearest(ball, flipper.pivot, getTip(flipper));
    const dx = ball.x - nearest.x;
    const dy = ball.y - nearest.y;
    const distance = Math.hypot(dx, dy) || 0.001;
    const radius = BALL_RADIUS + FLIPPER_RADIUS;
    if (distance >= radius) return;
    const nx = dx / distance;
    const ny = dy / distance;
    ball.x = nearest.x + nx * radius;
    ball.y = nearest.y + ny * radius;

    // The flipper moves too, and faster the farther out it was hit.
    const turn = flipper.speed * flipper.side;
    const pushX = -turn * (nearest.y - flipper.pivot.y);
    const pushY = turn * (nearest.x - flipper.pivot.x);
    const impact = -((ball.vx - pushX) * nx + (ball.vy - pushY) * ny);
    if (impact <= 0) return;
    const bounce = flipper.speed === 0 ? 0.25 : 0.1;
    ball.vx += nx * impact * (1 + bounce);
    ball.vy += ny * impact * (1 + bounce);
  }

  private collect(ball: Ball) {
    STARS.forEach((star, index) => {
      if (!this.hasStar[index]) return;
      if (Math.hypot(ball.x - star.x, ball.y - star.y) > 7) return;
      this.hasStar[index] = false;
      this.addPoints(50);
      const left = this.hasStar.filter(Boolean).length;
      this.play("gem", 2 ** ((STARS.length - left) / 12));
      if (left > 0) return;
      this.hasStar = STARS.map(() => true);
      this.multiplier++;
      this.play("levelUp");
      if (this.balls.length < MAX_BALLS) this.serve();
    });
  }

  draw(lcd: Lcd) {
    lcd.clear("#27324a");
    const { left, right, top } = TABLE;
    lcd.rect(left, top + CORNER, right - left + 1, HEIGHT, "#3c4d6b");
    lcd.rect(left + CORNER, top, right - left - CORNER * 2, CORNER, "#3c4d6b");
    lcd.disc(left + CORNER, top + CORNER, CORNER, "#3c4d6b");
    lcd.disc(right - CORNER, top + CORNER, CORNER, "#3c4d6b");
    lcd.disc(MIDDLE, 45, 23, "#465a7b");
    lcd.disc(MIDDLE, 45, 18, "#3c4d6b");
    this.drawScore(lcd);

    STARS.forEach(({ x, y }, index) => {
      const color = this.hasStar[index] ? undefined : "#2f3d58";
      lcd.sprite(STAR, x - 3, y - 2, { color });
    });

    SLINGS.forEach(([a, b, c], index) => {
      const color = this.slingHits[index] > 0 ? "#fde68a" : "#f97316";
      for (let step = 0; step <= 12; step++) {
        const share = step / 12;
        lcd.line(
          a.x + (b.x - a.x) * share,
          a.y + (b.y - a.y) * share,
          c.x,
          c.y,
          color,
        );
      }
    });

    for (const { from, to, bounce } of WALLS)
      if (bounce !== 0.4) lcd.line(from.x, from.y, to.x, to.y, "#c3cfe0", 2);
    // Fills what is under the slopes to the flippers.
    for (let x = 0; x < LEFT_PIVOT.x - left; x++) {
      const y = 103 + (x * 19) / (LEFT_PIVOT.x - left);
      lcd.rect(left + x, y, 1, HEIGHT, "#27324a");
      lcd.rect(right - x, y, 1, HEIGHT, "#27324a");
    }

    const [petBumper, ...others] = this.bumpers;
    lcd.disc(petBumper.x, petBumper.y, petBumper.radius + 1, INK);
    lcd.disc(
      petBumper.x,
      petBumper.y,
      petBumper.radius,
      petBumper.hit > 0 ? "#fde68a" : "#8ba0c4",
    );
    drawPet(lcd, this.pet, petBumper.x, petBumper.y + 11, {
      mood: petBumper.hit > 0 ? "cuddle" : undefined,
      time: this.time,
    });
    for (const { x, y, radius, hit } of others) {
      lcd.disc(x, y, radius + 1, INK);
      lcd.disc(x, y, radius, hit > 0 ? "#ffffff" : "#c43d55");
      lcd.disc(x, y, radius - 3, hit > 0 ? "#fde68a" : "#ec7f94");
    }

    for (const flipper of this.flippers) {
      const tip = getTip(flipper);
      const { x, y } = flipper.pivot;
      lcd.line(x, y, tip.x, tip.y, INK, 7);
      lcd.line(x, y, tip.x, tip.y, "#eab308", 5);
      lcd.rect(x, y, 1, 1, INK);
    }

    for (const { x, y } of this.balls) {
      lcd.disc(x, y, BALL_RADIUS, INK);
      lcd.disc(x, y, BALL_RADIUS - 1, "#eceee6");
      lcd.rect(x - 1, y - 1, 1, 1, "#ffffff");
    }

    SIDES.forEach((button, index) => {
      const x = index === 0 ? 13 : WIDTH - 14;
      if (!this.hasFlipped[index]) drawHint(lcd, button, x, 119, this.time);
    });
  }

  /** Painted on the table, so the ball rolls over it. */
  private drawScore(lcd: Lcd) {
    const scale = this.score > 999_999 ? 1 : 2;
    lcd.text(this.score, MIDDLE, 66, {
      align: "center",
      color: "#fde68a",
      scale,
    });
    const left = this.multiplier > 1 ? MIDDLE - 18 : MIDDLE - 8;
    for (let index = 0; index < LIVES; index++)
      lcd.disc(
        left + index * 8,
        85,
        2,
        index < this.lives ? "#eceee6" : "#2f3d58",
      );
    if (this.multiplier > 1)
      lcd.text(`×${this.multiplier}`, MIDDLE + 8, 82, { color: "#ec7f94" });
  }
}
