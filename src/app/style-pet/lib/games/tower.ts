import type { Button } from "../buttons";
import { drawHint } from "../hints";
import { INK, LIGHT, mixColors, PAPER, WIDTH, type Lcd } from "../lcd";
import type { Pet } from "../pet";
import { drawPet } from "../pet-picture";
import { CLOUD } from "../sprites";
import type { Game, Play } from "./game";

const BLOCK_HEIGHT = 10;
const FIRST_WIDTH = 60;
const SLIDE_TOP = 94;
/** A block this close to the right place snaps to it. */
const SNAP = 2;
const PERFECTS_TO_GROW = 3;
const GROWTH = 6;
const GRAVITY = 420;
const HOP_SECONDS = 0.28;
const FALL_SECONDS = 1.1;
const COLORS = [
  ["#c43d55", "#ec7f94"],
  ["#f97316", "#fdba74"],
  ["#eab308", "#fde68a"],
  ["#4d9c4a", "#93cf86"],
  ["#52a8bd", "#b9ecf5"],
  ["#4338ca", "#818cf8"],
  ["#9d4edd", "#d0a5f5"],
];
/** From the ground up to where the stars are. */
const SKY = [PAPER, "#9fb3a8", "#7e98a3", "#4c5f7a", "#262c47"];
const BLOCKS_PER_SKY = 12;

type Block = { x: number; width: number };
type Scrap = Block & { y: number; speed: number; color: number };

export class Tower implements Game {
  score = 0;
  isOver = false;
  /** From the ground up. */
  blocks: Block[] = [{ x: (WIDTH - FIRST_WIDTH) / 2, width: FIRST_WIDTH }];
  sliding: Block & { direction: number } = {
    x: -FIRST_WIDTH / 2,
    width: FIRST_WIDTH,
    direction: 1,
  };

  private scraps: Scrap[] = [];
  private streak = 0;
  private time = 0;
  private hopFrom = WIDTH / 2;
  private hopTime = HOP_SECONDS;
  private flash = 0;
  /** How long ago a block missed. */
  private missedFor: number | null = null;
  private camera = SLIDE_TOP + 2 * BLOCK_HEIGHT;

  constructor(
    private pet: Pet,
    private play: Play,
  ) {}

  press(button: Button) {
    if (button !== "LEFT" && button !== "RIGHT" && button !== "UP") this.drop();
  }

  private drop() {
    if (this.missedFor !== null) return;
    const { x, width, direction } = this.sliding;
    const below = this.blocks[this.blocks.length - 1];
    const color = this.blocks.length;
    const y = -(this.blocks.length + 1) * BLOCK_HEIGHT;
    const left = Math.max(x, below.x);
    const right = Math.min(x + width, below.x + below.width);

    if (right - left < 2) {
      this.scraps.push({ x, y, width, speed: 0, color });
      this.missedFor = 0;
      this.play("gone");
      return;
    }

    let landed = { x: left, width: right - left };
    if (Math.abs(x - below.x) <= SNAP) {
      this.streak++;
      this.flash = 0.25;
      landed = { ...below };
      if (this.streak >= PERFECTS_TO_GROW) {
        const grown = Math.min(FIRST_WIDTH, below.width + GROWTH);
        landed = { x: below.x - (grown - below.width) / 2, width: grown };
      }
      this.play("perfect", 2 ** (Math.min(this.streak - 1, 12) / 12));
    } else {
      this.streak = 0;
      const isLeft = x < below.x;
      const scrap = Math.abs(x - below.x);
      this.scraps.push({
        x: isLeft ? x : right,
        y,
        width: scrap,
        speed: 0,
        color,
      });
      this.play("land");
    }

    this.blocks.push(landed);
    this.score++;
    this.hopFrom = x + width / 2;
    this.hopTime = 0;
    this.sliding = {
      x: direction > 0 ? WIDTH - landed.width / 2 : -landed.width / 2,
      width: landed.width,
      direction: -direction,
    };
  }

  update(seconds: number) {
    this.time += seconds;
    this.flash = Math.max(0, this.flash - seconds);
    this.hopTime += seconds;

    const top = -(this.blocks.length + 1) * BLOCK_HEIGHT;
    this.camera += (SLIDE_TOP - top - this.camera) * Math.min(1, seconds * 8);

    for (const scrap of this.scraps) {
      scrap.speed += GRAVITY * seconds;
      scrap.y += scrap.speed * seconds;
    }
    this.scraps = this.scraps.filter(({ y }) => y + this.camera < 200);

    if (this.missedFor !== null) {
      this.missedFor += seconds;
      this.isOver = this.missedFor > FALL_SECONDS;
      return;
    }

    const { sliding } = this;
    const speed = Math.min(155, 62 + this.score * 1.9);
    sliding.x += sliding.direction * speed * seconds;
    const first = -sliding.width / 2;
    const last = WIDTH - sliding.width / 2;
    if (sliding.x < first || sliding.x > last) {
      sliding.x = Math.min(last, Math.max(first, sliding.x));
      sliding.direction = sliding.x === first ? 1 : -1;
    }
  }

  draw(lcd: Lcd) {
    const height = this.blocks.length;
    const step = Math.min(SKY.length - 1.001, height / BLOCKS_PER_SKY);
    const index = Math.floor(step);
    lcd.clear(mixColors(SKY[index], SKY[index + 1], step - index));
    this.drawScenery(lcd, height);

    const topOf = (level: number) => this.camera - (level + 1) * BLOCK_HEIGHT;
    this.blocks.forEach((block, level) => {
      const y = topOf(level);
      if (y > 150) return;
      drawBlock(lcd, block, y, level);
      const isTop = level === height - 1;
      if (isTop && this.flash > 0)
        lcd.rect(block.x, y, block.width, 9, "#ffffff");
    });
    for (const scrap of this.scraps)
      drawBlock(lcd, scrap, this.camera + scrap.y, scrap.color);

    const y = topOf(height);
    const middle = this.sliding.x + this.sliding.width / 2;
    if (this.missedFor === null) {
      drawBlock(lcd, this.sliding, y, height);
      const hop = Math.min(1, this.hopTime / HOP_SECONDS);
      const x = this.hopFrom + (middle - this.hopFrom) * hop;
      const jump = Math.sin(hop * Math.PI) * 14;
      drawPet(lcd, this.pet, x, y - jump, {
        time: this.time,
        mood: hop < 1 ? "cuddle" : undefined,
      });
    } else {
      // A moment in the air, like in a cartoon.
      const fall = Math.max(0, this.missedFor - 0.3);
      const drop = (fall * fall * GRAVITY) / 2;
      drawPet(lcd, this.pet, middle, y + drop, { mood: "scared" });
    }

    const color = step > 2 ? LIGHT : INK;
    lcd.text(this.score, WIDTH / 2, 6, { align: "center", scale: 2, color });
    if (this.score === 0 && this.missedFor === null)
      drawHint(lcd, "A", 138, 124, this.time);
  }

  private drawScenery(lcd: Lcd, height: number) {
    const ground = this.camera;
    if (ground < 260) {
      const far = ground * 0.5 + 62;
      lcd.disc(28, far + 44, 52, "#8b9b7b");
      lcd.disc(118, far + 56, 62, "#84957a");
      lcd.rect(0, ground, WIDTH, 100, "#5f7a4e");
      lcd.rect(0, ground, WIDTH, 2, "#83a068");
    }
    for (let index = 0; index < 14; index++) {
      const y = ground * 0.6 - 130 - index * 34;
      const x = ((index * 67 + this.time * (3 + (index % 3))) % 200) - 30;
      if (height > 4 && height < BLOCKS_PER_SKY * 3)
        lcd.sprite(CLOUD, x, y, { color: "#c3d0c0" });
    }
    for (let index = 0; index < 40 && height > BLOCKS_PER_SKY * 2.5; index++) {
      const y = (index * 53 + ground * 0.12) % 144;
      const isLit = (index + Math.floor(this.time * 2)) % 7 > 0;
      if (isLit) lcd.rect((index * 89) % WIDTH, y, 1, 1, "#eceee6");
    }
  }
}

export function drawBlock(
  lcd: Lcd,
  { x, width }: Block,
  y: number,
  level: number,
) {
  const [base, light] = COLORS[level % COLORS.length];
  lcd.rect(x, y, width, BLOCK_HEIGHT, INK);
  if (width < 3) return;
  lcd.rect(x + 1, y, width - 2, BLOCK_HEIGHT - 1, base);
  lcd.rect(x + 1, y, width - 2, 2, light);
}
