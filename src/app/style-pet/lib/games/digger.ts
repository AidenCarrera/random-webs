import type { Button, Direction } from "../buttons";
import { drawHint } from "../hints";
import { INK, WIDTH, type Lcd } from "../lcd";
import type { Pet } from "../pet";
import { drawMiniPet } from "../pet-picture";
import { HEART, ICONS } from "../sprites";
import type { Game, Play } from "./game";

export const COLUMNS = 10;
const TILE = 16;
const START_ROW = 1;
const ROWS_ABOVE = 9;
const HEADER = 12;

const DIG_SECONDS = 0.17;
const WALK_SECONDS = 0.11;
const FALL_SECONDS = 0.07;
const CRACK_SECONDS = 0.16;
const HITS_TO_BREAK = 3;
const WOBBLE_SECONDS = 0.55;
const ROCK_SPEED = 9;
const END_SECONDS = 1;

const FULL = 100;
const FOOD = 40;
const FOOD_EVERY = 7;

const LAYER_ROWS = 25;
const LAYERS = [
  { dirt: "#a9793f", speck: "#8a5f2e", cave: "#4d3823", gem: "#52a8bd" },
  { dirt: "#a65a45", speck: "#844131", cave: "#47251e", gem: "#eab308" },
  { dirt: "#5f7f8c", speck: "#4a6673", cave: "#26363e", gem: "#ec4899" },
  { dirt: "#7c5f99", speck: "#624a7c", cave: "#332643", gem: "#4ade80" },
];
const getLayer = (row: number) =>
  Math.floor(Math.max(0, row - START_ROW - 1) / LAYER_ROWS);

type Cell = "EMPTY" | "DIRT" | "GEM" | "FOOD";
export type Rock = {
  column: number;
  /** In between two rows while it falls. */
  row: number;
  state: "STILL" | "WOBBLING" | "FALLING";
  time: number;
  hits: number;
};
type Popup = { text: string; x: number; y: number; left: number };

const STEPS: Record<Direction, [number, number]> = {
  UP: [0, -1],
  DOWN: [0, 1],
  LEFT: [-1, 0],
  RIGHT: [1, 0],
};

export class Digger implements Game {
  isOver = false;
  column = 4;
  row = START_ROW;
  energy = FULL;
  rocks: Rock[] = [];

  private rows = new Map<number, Cell[]>();
  private nextRow = 0;
  private lastFood = START_ROW;
  private bonus = 0;

  private from = { column: 4, row: START_ROW };
  private stepLeft = 0;
  private stepSeconds = 1;
  /** Directions that are held down, the newest one last. */
  private held: Direction[] = [];
  private queued: Direction | null = null;
  private hasMoved = false;

  private popups: Popup[] = [];
  private time = 0;
  private camera = 0;
  private endedFor: number | null = null;

  constructor(
    private pet: Pet,
    private play: Play,
  ) {
    this.digAhead();
  }

  get score() {
    return this.row - START_ROW + this.bonus;
  }

  press(button: Button) {
    if (!(button in STEPS)) return;
    this.queued = button as Direction;
    this.held = [...this.held.filter((held) => held !== button), this.queued];
  }

  release(button: Button) {
    this.held = this.held.filter((held) => held !== button);
  }

  getCell(column: number, row: number): Cell {
    return this.rows.get(row)?.[column] ?? "EMPTY";
  }

  private getRock = (column: number, row: number) =>
    this.rocks.find(
      (rock) => rock.column === column && Math.abs(rock.row - row) < 0.6,
    );

  private isFree = (column: number, row: number) =>
    this.getCell(column, row) === "EMPTY" && !this.getRock(column, row);

  private digAhead() {
    while (this.nextRow < this.row + ROWS_ABOVE + 3) {
      const row = this.nextRow++;
      if (row <= START_ROW) {
        this.rows.set(row, Array<Cell>(COLUMNS).fill("EMPTY"));
        continue;
      }
      const rockChance = Math.min(0.17, 0.07 + row / 900);
      const isNear = (column: number) =>
        this.rocks.some(
          (rock) => row - rock.row <= 1 && Math.abs(rock.column - column) <= 1,
        );
      this.rows.set(
        row,
        Array.from({ length: COLUMNS }, (_, column): Cell => {
          const luck = Math.random();
          // Two rocks never touch, so there's always a way around.
          if (row > START_ROW + 2 && luck < rockChance && !isNear(column)) {
            this.rocks.push({ column, row, state: "STILL", time: 0, hits: 0 });
            return "EMPTY";
          }
          if (luck > 0.94) return "GEM";
          return luck > 0.9 && row > START_ROW + 6 ? "EMPTY" : "DIRT";
        }),
      );
      if (row - this.lastFood >= FOOD_EVERY) {
        this.lastFood = row;
        const free = this.rows
          .get(row)!
          .flatMap((cell, column) => (cell === "DIRT" ? [column] : []));
        const column = free[Math.floor(Math.random() * free.length)];
        if (column !== undefined) this.rows.get(row)![column] = "FOOD";
      }
    }
    for (const row of this.rows.keys())
      if (row < this.row - ROWS_ABOVE) this.rows.delete(row);
    this.rocks = this.rocks.filter((rock) => rock.row > this.row - ROWS_ABOVE);
  }

  private end() {
    this.endedFor = 0;
    this.play("gone");
  }

  private startStep(column: number, row: number, seconds: number) {
    this.from = { column: this.column, row: this.row };
    this.column = column;
    this.row = row;
    this.stepLeft = seconds;
    this.stepSeconds = seconds;
  }

  private popUp(text: string, column: number, row: number) {
    this.popups.push({
      text,
      x: column * TILE + TILE / 2,
      y: row * TILE,
      left: 0.7,
    });
  }

  /** Decides what to do next, once the last step is done. */
  private act() {
    if (this.isFree(this.column, this.row + 1) && this.row > START_ROW) {
      this.startStep(this.column, this.row + 1, FALL_SECONDS);
      return;
    }
    const direction = this.queued ?? this.held[this.held.length - 1];
    this.queued = null;
    if (!direction || direction === "UP") return;

    const [dx, dy] = STEPS[direction];
    const column = this.column + dx;
    const row = this.row + dy;
    if (column < 0 || column >= COLUMNS) return;
    this.hasMoved = true;

    const rock = this.getRock(column, row);
    if (rock) {
      this.from = { column: this.column, row: this.row };
      this.stepLeft = this.stepSeconds = CRACK_SECONDS;
      this.play("crack", 1 + rock.hits * 0.2);
      if (++rock.hits < HITS_TO_BREAK) return;
      this.rocks = this.rocks.filter((other) => other !== rock);
      return;
    }

    const cell = this.getCell(column, row);
    this.startStep(column, row, cell === "EMPTY" ? WALK_SECONDS : DIG_SECONDS);
    if (cell === "EMPTY") return;
    this.rows.get(row)![column] = "EMPTY";
    if (cell === "DIRT") this.play("dig", 0.9 + Math.random() * 0.3);
    if (cell === "GEM") {
      const value = 5 * (1 + getLayer(row));
      this.bonus += value;
      this.popUp(`+${value}`, column, row);
      this.play("gem");
    }
    if (cell === "FOOD") {
      this.energy = Math.min(FULL, this.energy + FOOD);
      this.play("feed");
    }
  }

  update(seconds: number) {
    this.time += seconds;
    for (const popup of this.popups) {
      popup.left -= seconds;
      popup.y -= seconds * 18;
    }
    this.popups = this.popups.filter(({ left }) => left > 0);

    const goal = Math.max(0, this.row * TILE - 52);
    this.camera += (goal - this.camera) * Math.min(1, seconds * 7);

    if (this.endedFor !== null) {
      this.endedFor += seconds;
      this.isOver = this.endedFor > END_SECONDS;
      return;
    }

    this.stepLeft -= seconds;
    if (this.stepLeft <= 0) this.act();
    this.digAhead();
    this.updateRocks(seconds);

    if (this.hasMoved) this.energy -= (3.2 + this.row * 0.012) * seconds;
    if (this.energy <= 0 && this.endedFor === null) this.end();
  }

  private updateRocks(seconds: number) {
    for (const rock of this.rocks) {
      if (rock.state === "FALLING") {
        const next = rock.row + ROCK_SPEED * seconds;
        const landing = Math.floor(rock.row) + 1;
        const isBlocked =
          this.getCell(rock.column, landing) !== "EMPTY" ||
          this.rocks.some(
            (other) =>
              other !== rock &&
              other.column === rock.column &&
              other.row > rock.row &&
              other.row - rock.row < 1.05,
          );
        if (isBlocked) {
          rock.row = Math.floor(rock.row + 0.05);
          rock.state = "STILL";
          this.play("land", 0.8);
          continue;
        }
        rock.row = next;
        const isHit =
          rock.column === this.column &&
          this.row > rock.row &&
          this.row - rock.row < 0.7;
        if (isHit && this.endedFor === null) this.end();
        continue;
      }

      const isHeld =
        !this.isFree(rock.column, rock.row + 1) ||
        // Resting on the pet's head is fine, until it moves away.
        (rock.state === "STILL" &&
          rock.column === this.column &&
          rock.row + 1 === this.row &&
          this.stepLeft <= 0);
      if (isHeld) {
        rock.state = "STILL";
        rock.time = 0;
        continue;
      }
      rock.state = "WOBBLING";
      rock.time += seconds;
      if (rock.time > WOBBLE_SECONDS) rock.state = "FALLING";
    }
  }

  draw(lcd: Lcd) {
    lcd.clear("#9fb3a8");
    lcd.shiftY = HEADER - Math.round(this.camera);
    const first = Math.floor(this.camera / TILE);
    for (let row = first; row < first + 10; row++) this.drawRow(lcd, row);

    for (const rock of this.rocks) {
      const isLoose = rock.state === "WOBBLING";
      const wobble = isLoose ? Math.round(Math.sin(rock.time * 45)) : 0;
      drawRock(lcd, rock.column * TILE + wobble, rock.row * TILE, rock.hits);
    }

    const left = Math.max(0, this.stepLeft / this.stepSeconds);
    const column = this.column + (this.from.column - this.column) * left;
    const row = this.row + (this.from.row - this.row) * left;
    const isBusy = this.stepLeft > 0;
    const bob = isBusy ? Math.round(Math.sin(this.time * 40)) : 0;
    const x = column * TILE + 2;
    const y = row * TILE + 5;
    const isBlinking =
      (this.endedFor ?? 0) * 8 - 1 > 0 && this.time % 0.2 < 0.1;
    if (!isBlinking) drawMiniPet(lcd, this.pet, x, y + bob);

    for (const popup of this.popups)
      lcd.text(popup.text, popup.x, popup.y, {
        align: "center",
        color: "#ffffff",
      });

    lcd.shiftY = 0;
    this.drawHeader(lcd);
    if (!this.hasMoved) drawHint(lcd, "DOWN", WIDTH / 2 + 34, 30, this.time);
  }

  private drawHeader(lcd: Lcd) {
    lcd.rect(0, 0, WIDTH, HEADER, INK);
    const isLow = this.energy < 25 && this.time % 0.4 < 0.2;
    lcd.sprite(HEART, 4, 4, isLow ? { color: "#7d1f3a" } : {});
    lcd.rect(13, 4, 74, 5, "#414b3a");
    const share = Math.max(0, this.energy / FULL);
    lcd.rect(13, 4, 74 * share, 5, share < 0.25 ? "#ec7f94" : "#b4c44a");
    lcd.text(this.score, WIDTH - 4, 3, { align: "right", color: "#eceee6" });
  }

  private drawRow(lcd: Lcd, row: number) {
    const layer = LAYERS[getLayer(row) % LAYERS.length];
    const y = row * TILE;
    const isEmpty = (column: number, row: number) =>
      this.getCell(column, row) === "EMPTY";

    for (let column = 0; column < COLUMNS; column++) {
      const x = column * TILE;
      const cell = this.getCell(column, row);
      if (cell === "EMPTY") {
        if (row > START_ROW) lcd.rect(x, y, TILE, TILE, layer.cave);
        continue;
      }
      lcd.rect(x, y, TILE, TILE, layer.dirt);
      const seed = (column * 73 + row * 151) % 97;
      lcd.rect(x + 2 + (seed % 5), y + 3 + (seed % 3), 3, 2, layer.speck);
      lcd.rect(x + 9 + (seed % 4), y + 9 + (seed % 5), 2, 2, layer.speck);
      if (seed % 3 === 0) lcd.rect(x + 3, y + 11, 2, 1, layer.speck);

      if (isEmpty(column, row - 1))
        lcd.rect(
          x,
          y,
          TILE,
          2,
          row === START_ROW + 1 ? "#7fa05c" : layer.speck,
        );
      if (isEmpty(column, row + 1))
        lcd.rect(x, y + TILE - 1, TILE, 1, layer.speck);
      if (column > 0 && isEmpty(column - 1, row))
        lcd.rect(x, y, 1, TILE, layer.speck);
      if (column < COLUMNS - 1 && isEmpty(column + 1, row))
        lcd.rect(x + TILE - 1, y, 1, TILE, layer.speck);

      if (cell === "FOOD") lcd.sprite(ICONS.feed, x + 3, y + 3);
      if (cell === "GEM")
        drawGem(lcd, x + 8, y + 8, layer.gem, this.time + seed);
    }
  }
}

export function drawGem(
  lcd: Lcd,
  x: number,
  y: number,
  color: string,
  time: number,
) {
  for (let row = -4; row <= 5; row++) {
    const half = row < 0 ? 5 + Math.min(0, row + 2) : 5 - row;
    lcd.rect(x - half - 1, y + row, half * 2 + 2, 1, INK);
    if (row > -4 && row < 4) lcd.rect(x - half, y + row, half * 2, 1, color);
  }
  lcd.rect(x - 3, y - 2, 2, 2, "#ffffff");
  if (time % 2.5 < 0.15) lcd.rect(x + 1, y - 1, 2, 2, "#ffffff");
}

export function drawRock(lcd: Lcd, x: number, y: number, hits = 0) {
  lcd.disc(x + 7.5, y + 7.5, 7.5, INK);
  lcd.disc(x + 7.5, y + 7.5, 6.5, "#8d9490");
  lcd.disc(x + 6, y + 6, 4, "#b3bab5");
  lcd.rect(x + 9, y + 10, 2, 2, "#6c7370");
  if (hits > 0) lcd.line(x + 4, y + 3, x + 9, y + 9, INK);
  if (hits > 1) lcd.line(x + 12, y + 4, x + 6, y + 12, INK);
}
