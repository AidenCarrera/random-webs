import type { Button } from "./buttons";
import { COLUMNS, getPace, NEW_GAME, tick, type CatchGame } from "./catch";
import type { Play } from "./games/game";
import { drawHint } from "./hints";
import { DIM, INK, LIGHT, PAPER, measureText, WIDTH, type Lcd } from "./lcd";
import {
  CARE_PACES,
  careFor,
  cleanName,
  describeLevel,
  getGoal,
  LOW,
  NAME_LENGTH,
  passTime,
  rewardCatch,
  startOver,
  type Care,
  type Need,
  type Pet,
} from "./pet";
import { drawPet, type Mood } from "./pet-picture";
import { petStore } from "./pet-store";
import type { MenuRow, Screen } from "./screen";
import {
  BUBBLE,
  HEART,
  ICONS,
  SLEEPY,
  SPIDER,
  TREATS,
  type Sprite,
} from "./sprites";
import {
  ACCESSORIES,
  getUnlocked,
  HATS,
  LEVEL_REWARDS,
  SKINS,
} from "./wardrobe";
import { drawRows, stepThrough } from "./rows";

/** What the pet needs, and how it gets it, are the same picture. */
const CHOICES = [
  { name: "feed", need: "hunger" },
  { name: "cuddle", need: "happiness" },
  { name: "sleep", need: "energy" },
  { name: "clean", need: "cleanliness" },
  { name: "catch" },
  { name: "style" },
] as const satisfies { name: keyof typeof ICONS; need?: Need }[];

const SLOT_WIDTH = 25;
const SLOTS_LEFT = (WIDTH - SLOT_WIDTH * CHOICES.length) / 2;
const SLOTS_TOP = 117;
const FLOOR = 105;

const NOTE_SECONDS = 1.8;
/** Buttons change their meaning at the end of a game, or of a pet. */
const SETTLE_SECONDS = 0.7;
const TOO_TIRED = 10;
const DIZZY_SECONDS = 2;

const STYLE_TOP = 77;
const LETTERS = " ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-.!?&+'";

const CATCH_TOP = 14;
const CATCH_ROW = 19;
const CATCH_COLUMN = WIDTH / COLUMNS;

type Note = { text: string; mood?: Mood; left: number };

export class PetScreen implements Screen {
  repeats = true;
  private view: "HOME" | "STYLE" | "NAME" = "HOME";
  private choice = 0;
  private row = 0;
  private note: Note | null = null;
  private letters: string[] = [];
  private cursor = 0;

  private game: CatchGame | null = null;
  private column = 2;
  private sinceTick = 0;

  private sinceStep = 0;
  private settling = 0;
  private time = 0;

  constructor(
    private play: Play,
    private exit: () => void,
  ) {}

  private get pet() {
    return petStore.get();
  }

  get status() {
    const { pet, note, game } = this;
    if (game) return `Caught ${game.score}, lives ${game.lives}`;
    if (this.view === "NAME") return `Name: ${this.letters.join("")}`;
    if (this.view === "STYLE") {
      const { label, value } = this.getRows()[this.row];
      return `${label}, ${value}`;
    }
    if (note) return note.text;
    if (pet.status === "DEAD") return `${pet.petName} is gone. New pet`;
    const { name, ...choice } = CHOICES[this.choice];
    const need = "need" in choice ? ` ${Math.round(pet[choice.need])}` : "";
    return `${pet.petName}: ${name}${need}`;
  }

  /** Saves the pet and says what happened, or celebrates if it grew. */
  private report(next: Pet, text: string, care?: Care) {
    const hasGrown = next.level > this.pet.level;
    petStore.update(next);
    this.note = {
      text: hasGrown ? describeLevel(next) : text,
      mood: hasGrown ? "cuddle" : care,
      left: hasGrown ? NOTE_SECONDS * 1.6 : NOTE_SECONDS,
    };
    if (hasGrown) this.play("levelUp");
    else if (care) this.play(care);
  }

  private care(kind: Care) {
    const { pet, message } = careFor(this.pet, kind);
    if (pet === this.pet) this.say(message);
    else this.report(pet, message, kind);
  }

  private say(text: string, mood?: Mood) {
    this.note = { text, mood, left: NOTE_SECONDS };
  }

  private getRows(): MenuRow[] {
    const { level } = this.pet;
    const change = () => this.play("select");
    return [
      { label: "NAME", value: this.pet.petName },
      stepThrough(
        "COLOR",
        "skin",
        getUnlocked(SKINS, level),
        change,
        (skin) => SKINS[skin].label,
      ),
      stepThrough("HAT", "hat", getUnlocked(HATS, level), change),
      stepThrough("GEAR", "accessory", getUnlocked(ACCESSORIES, level), change),
    ];
  }

  press(button: Button) {
    if (this.settling > 0) return;
    if (this.game) this.pressInCatch(button);
    else if (this.view === "NAME") this.pressInName(button);
    else if (this.view === "STYLE") this.pressInStyle(button);
    else this.pressAtHome(button);
  }

  private pressAtHome(button: Button) {
    const { pet } = this;
    if (button === "B") return this.exit();
    if (pet.status === "DEAD") {
      if (button !== "A") return;
      petStore.update(startOver(pet));
      this.play("levelUp");
      this.choice = 0;
      return;
    }
    if (button === "LEFT" || button === "RIGHT") {
      const step = button === "LEFT" ? CHOICES.length - 1 : 1;
      this.choice = (this.choice + step) % CHOICES.length;
      this.note = null;
      this.play("click");
    }
    if (button === "A") this.choose();
  }

  private choose() {
    const { name } = CHOICES[this.choice];
    if (name === "style") {
      this.view = "STYLE";
      this.row = 0;
      this.note = null;
      this.play("select");
      return;
    }
    if (this.pet.status === "SLEEPING") return this.wake();
    if (name !== "catch") return this.care(name);
    if (this.pet.energy < TOO_TIRED) return this.say("TOO TIRED");
    this.game = NEW_GAME;
    this.column = 2;
    this.sinceTick = 0;
    this.note = null;
    this.play("select");
  }

  private wake() {
    petStore.update({ status: "IDLE" });
    this.play("select");
    this.note = null;
  }

  private pressInStyle(button: Button) {
    const rows = this.getRows();
    if (button === "B") {
      this.view = "HOME";
      this.play("select");
    } else if (button === "UP" || button === "DOWN") {
      const step = button === "UP" ? rows.length - 1 : 1;
      this.row = (this.row + step) % rows.length;
      this.play("click");
    } else if (rows[this.row].change) {
      rows[this.row].change!(button === "LEFT" ? -1 : 1);
    } else if (button === "A") this.editName();
  }

  private editName() {
    this.letters = [...this.pet.petName];
    this.cursor = Math.min(this.letters.length, NAME_LENGTH - 1);
    this.view = "NAME";
    this.play("select");
  }

  private pressInName(button: Button) {
    const { letters } = this;
    if (button === "UP" || button === "DOWN") {
      const step = button === "UP" ? 1 : LETTERS.length - 1;
      const index = LETTERS.indexOf(letters[this.cursor] ?? " ");
      letters[this.cursor] = LETTERS[(index + step) % LETTERS.length];
      this.play("click");
    } else if (button === "LEFT") {
      this.cursor = Math.max(0, this.cursor - 1);
    } else if (button === "RIGHT") {
      this.moveRight();
    } else if (button === "B") {
      if (letters.length === 0) return this.finishName();
      // Takes away the letter here, or the one before an empty place.
      if (this.cursor >= letters.length) this.cursor--;
      letters.splice(this.cursor, 1);
      this.play("click");
    } else this.finishName();
  }

  private moveRight() {
    const last = Math.min(this.letters.length, NAME_LENGTH - 1);
    this.cursor = Math.min(last, this.cursor + 1);
  }

  private finishName() {
    const petName = cleanName(this.letters.join("").trim());
    if (petName) petStore.update({ petName });
    this.view = "STYLE";
    this.play("levelUp");
  }

  type(key: string) {
    // Longer ones are keys like "Backspace".
    if (this.view !== "NAME" || key.length > 1) return false;
    const letter = cleanName(key);
    if (!letter) return true;
    this.letters[this.cursor] = letter;
    this.moveRight();
    this.play("click");
    return true;
  }

  private pressInCatch(button: Button) {
    if (button === "LEFT") this.column = Math.max(0, this.column - 1);
    if (button === "RIGHT")
      this.column = Math.min(COLUMNS - 1, this.column + 1);
    if (button === "B") {
      this.game = null;
      this.play("select");
    }
  }

  tap(x: number, y: number) {
    if (this.settling > 0) return;
    if (this.game) return this.press(x < WIDTH / 2 ? "LEFT" : "RIGHT");
    if (this.view === "NAME") return;
    if (this.view === "STYLE") {
      const row = Math.floor((y - STYLE_TOP) / 12);
      if (row < 0) return this.press("B");
      if (row >= this.getRows().length) return;
      this.row = row;
      return this.press(row === 0 ? "A" : x < 90 ? "LEFT" : "RIGHT");
    }
    if (this.pet.status === "DEAD") return this.press("A");
    if (y > SLOTS_TOP - 3) {
      const slot = Math.floor((x - SLOTS_LEFT) / SLOT_WIDTH);
      this.choice = Math.min(CHOICES.length - 1, Math.max(0, slot));
      return this.choose();
    }
    if (this.pet.status === "SLEEPING") this.wake();
    else this.care("cuddle");
  }

  shake(strength: number) {
    if (Math.abs(strength) < 0.6 || this.view !== "HOME" || this.game) return;
    if (this.pet.status === "DEAD") return;
    if (this.pet.status === "SLEEPING") petStore.update({ status: "IDLE" });
    if (this.note?.mood !== "scared") this.play("miss", 1.6);
    this.note = { text: "DIZZY", mood: "scared", left: DIZZY_SECONDS };
  }

  update(seconds: number) {
    this.time += seconds;
    this.settling -= seconds;
    if (this.note && (this.note.left -= seconds) <= 0) this.note = null;
    if (this.game) return this.updateCatch(seconds, this.game);

    this.sinceStep += seconds * 1000;
    if (this.sinceStep < CARE_PACES[this.pet.carePace]) return;
    this.sinceStep = 0;
    const next = passTime(this.pet);
    if (next === this.pet) return;
    if (next.level > this.pet.level) return this.report(next, "");
    petStore.update(next);
    if (next.status !== "DEAD") return;
    this.play("gone");
    this.view = "HOME";
    this.note = null;
    this.settling = SETTLE_SECONDS;
  }

  private updateCatch(seconds: number, game: CatchGame) {
    this.sinceTick += seconds * 1000;
    if (this.sinceTick < getPace(game)) return;
    this.sinceTick = 0;
    const next = tick(game, this.column);
    if (next.lives < game.lives) this.play("miss");
    else if (next.score > game.score) this.play("select");
    this.game = next.lives > 0 ? next : null;
    if (this.game) return;
    const { pet, message } = rewardCatch(this.pet, next.score);
    this.report(pet, message);
    this.settling = SETTLE_SECONDS;
  }

  draw(lcd: Lcd) {
    if (this.game) this.drawCatch(lcd, this.game);
    else if (this.view === "HOME") this.drawHome(lcd);
    else this.drawStyle(lcd);
  }

  private drawHome(lcd: Lcd) {
    const { pet, note, time } = this;
    const isAsleep = pet.status === "SLEEPING";
    const isDead = pet.status === "DEAD";
    const mood = note?.mood;
    lcd.clear(isAsleep ? "#5d6d63" : PAPER);
    lcd.rect(0, FLOOR - 9, WIDTH, 60, isAsleep ? "#506057" : "#8a9a7a");

    let x = WIDTH / 2;
    let y = FLOOR;
    if (mood === "cuddle") y -= Math.abs(Math.sin(time * 6)) * 7;
    if (mood === "feed") y += Math.floor(time * 8) % 2;
    if (mood === "clean" || mood === "scared")
      x += Math.round(Math.sin(time * 22) * 2);
    if (!mood && !isDead && time % 1.6 < 0.8) y += 1;

    const shadow = isAsleep ? "#445349" : DIM;
    lcd.rect(x - 32, FLOOR - 1, 64, 3, shadow);
    lcd.rect(x - 28, FLOOR - 2, 56, 5, shadow);
    drawPet(lcd, pet, x, y, { scale: 3, mood, time });

    if (isAsleep) this.drawFloating(lcd, SLEEPY);
    if (mood === "cuddle") this.drawFloating(lcd, HEART);
    if (mood === "clean") this.drawFloating(lcd, BUBBLE);

    const color = isAsleep ? LIGHT : INK;
    lcd.text(`LV ${pet.level}`, 4, 4, { color });
    lcd.rect(4, 13, 30, 2, isAsleep ? "#445349" : DIM);
    lcd.rect(4, 13, (30 * pet.exp) / getGoal(pet.level), 2, color);
    lcd.text(pet.petName, WIDTH - 4, 4, { align: "right", color });

    if (note) drawNote(lcd, note.text, 25);
    if (isDead) {
      drawHint(lcd, "A", 104, 129, time);
      lcd.box(64, 118, 21, 22, INK);
      lcd.sprite(ICONS.egg, 69, 124 - (time % 0.8 < 0.4 ? 1 : 0));
    } else this.drawChoices(lcd);
  }

  private drawFloating(lcd: Lcd, sprite: Sprite) {
    [30, 122, 108].forEach((x, index) => {
      const share = (this.time / 1.8 + index / 3) % 1;
      if (share < 0.85)
        lcd.sprite(sprite, x + share * 8, 66 - share * 38, { scale: 2 });
    });
  }

  private drawChoices(lcd: Lcd) {
    CHOICES.forEach(({ name, ...choice }, index) => {
      const x = SLOTS_LEFT + index * SLOT_WIDTH;
      const isChosen = index === this.choice;
      lcd.box(x + 1, SLOTS_TOP, SLOT_WIDTH - 2, 24, isChosen ? INK : DIM);
      const lift = isChosen && this.time % 0.8 < 0.4 ? 1 : 0;
      const hasMeter = "need" in choice;
      lcd.sprite(ICONS[name], x + 7, SLOTS_TOP + (hasMeter ? 4 : 7) - lift);
      if (!hasMeter) return;

      const value = this.pet[choice.need];
      const isLow = value < LOW;
      lcd.rect(x + 4, SLOTS_TOP + 17, 17, 4, isChosen ? "#414b3a" : "#65745a");
      if (isLow && this.time % 0.6 < 0.3) return;
      const color = isLow ? "#ec7f94" : "#d5e3bd";
      const width = Math.max(1, Math.round((17 * value) / 100));
      lcd.rect(x + 4, SLOTS_TOP + 17, width, 4, color);
    });
  }

  private drawStyle(lcd: Lcd) {
    const { pet, time } = this;
    lcd.clear();
    lcd.rect(0, 60, WIDTH, HEIGHT_BELOW, "#8a9a7a");
    lcd.rect(WIDTH / 2 - 21, 66, 42, 3, DIM);
    drawPet(lcd, pet, WIDTH / 2, 67, { scale: 2, time });

    if (this.view === "NAME") return this.drawName(lcd);
    drawRows(lcd, this.getRows(), this.row, STYLE_TOP);
    const reward = LEVEL_REWARDS[pet.level + 1];
    if (!reward) return;
    lcd.text(`LV ${pet.level + 1}: ${reward}`, WIDTH / 2, 131, {
      align: "center",
      color: "#5b6a50",
    });
  }

  private drawName(lcd: Lcd) {
    const left = (WIDTH - NAME_LENGTH * 14) / 2;
    lcd.box(4, 88, WIDTH - 8, 36, INK);
    for (let index = 0; index < NAME_LENGTH; index++) {
      const middle = left + index * 14 + 7;
      const letter = this.letters[index] ?? " ";
      const isHere = index === this.cursor;
      if (isHere) {
        const lift = this.time % 0.8 < 0.4 ? 1 : 0;
        for (let row = 0; row < 3; row++) {
          lcd.rect(middle - row, 91 + row - lift, row * 2 + 1, 1, LIGHT);
          lcd.rect(middle - row, 120 - row + lift, row * 2 + 1, 1, LIGHT);
        }
        lcd.rect(middle - 6, 97, 13, 18, LIGHT);
      }
      lcd.rect(middle - 5, 116, 11, 1, "#5d6b53");
      lcd.text(letter, middle + 1, 102, {
        align: "center",
        color: isHere ? INK : LIGHT,
      });
    }
  }

  private drawCatch(lcd: Lcd, { score, lives, falling }: CatchGame) {
    lcd.clear();
    lcd.rect(0, HEIGHT_OF_GRASS, WIDTH, 20, "#7f9669");
    for (let index = 0; index < COLUMNS; index++)
      lcd.disc(index * CATCH_COLUMN + 15.5, HEIGHT_OF_GRASS + 6, 5, "#73895e");

    for (const { id, column, row, isSpider } of falling) {
      const x = column * CATCH_COLUMN + 6;
      const y = CATCH_TOP + row * CATCH_ROW;
      if (isSpider) lcd.rect(x + 9, 0, 1, y + 4, "#5b6a50");
      // Ids are even, so half of them pick the other treat.
      const sprite = isSpider ? SPIDER : TREATS[(id / 2) % TREATS.length];
      lcd.sprite(sprite, x, y, { scale: 2 });
    }
    const middle = this.column * CATCH_COLUMN + CATCH_COLUMN / 2;
    drawPet(lcd, this.pet, middle, 142, { time: this.time });

    lcd.rect(0, 0, WIDTH, 11, INK);
    for (let index = 0; index < lives; index++)
      lcd.sprite(HEART, 4 + index * 8, 3);
    lcd.text(score, WIDTH - 4, 2, { align: "right", color: LIGHT });
    if (score === 0 && falling.length < 4)
      drawHint(
        lcd,
        this.time % 1.6 < 0.8 ? "LEFT" : "RIGHT",
        80,
        60,
        this.time,
      );
  }
}

const HEIGHT_BELOW = 84;
const HEIGHT_OF_GRASS = 128;

function drawNote(lcd: Lcd, text: string, y: number) {
  const width = measureText(text) + 10;
  lcd.box((WIDTH - width) / 2, y - 3, width, 14, INK);
  lcd.text(text, WIDTH / 2, y, { align: "center", color: LIGHT });
}
