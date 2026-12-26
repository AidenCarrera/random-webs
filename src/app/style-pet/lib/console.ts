import type { Button, Direction } from "./buttons";
import { ART_HEIGHT, ART_WIDTH, GAMES } from "./games";
import type { Game, Play } from "./games/game";
import { HEIGHT, INK, Lcd, LIGHT, PAPER, WIDTH } from "./lcd";
import { BACKGROUNDS, CARE_PACES, MAX_VOLUME, SHELLS } from "./pet";
import { drawPet } from "./pet-picture";
import { PetScreen } from "./pet-screen";
import { petStore } from "./pet-store";
import { drawRows, ROW_HEIGHT, stepThrough } from "./rows";
import type { MenuRow, Screen } from "./screen";
import { ICONS, STAR } from "./sprites";
import { playTune, type Tune } from "./synth";

const REPEAT_AFTER = 0.3;
const REPEAT_EVERY = 0.12;
const MAX_REPEAT_STEP = 1 / 20;
const VOLUME_SECONDS = 1.2;
const BOOT_SECONDS = 1.7;
/** Nobody should start over by accident, with a button they still mash. */
const LOCK_SECONDS = 0.5;

const TILE_WIDTH = ART_WIDTH + 6;
const TILE_HEIGHT = ART_HEIGHT + 6;

type Files = { save: () => void; choose: () => void };
type ConsoleOptions = { files: Files; onStatus: (status: string) => void };

/** Everything that runs on the handheld. It knows nothing about its looks. */
export class Console {
  readonly lcd = new Lcd();
  isOn = true;
  hasPower = true;
  /** The game that is on the cartridge. */
  slot = 0;

  private screen: Screen;
  private isEjected = false;
  private held: { button: Direction; wait: number } | null = null;
  private showsVolumeFor = 0;
  private status = "";
  private tileArt = new Lcd(ART_WIDTH, ART_HEIGHT);

  constructor(private options: ConsoleOptions) {
    this.screen = this.createBoot(this.openMenu);
  }

  play: Play = (tune: Tune, pitch?: number) =>
    playTune(tune, petStore.get().volume / MAX_VOLUME, pitch);

  private show(screen: Screen) {
    this.screen = screen;
    this.held = null;
  }

  openMenu = () => this.show(this.createMenu());

  private openGame = () => {
    const { create, best } = GAMES[this.slot];
    if (!create) return this.show(new PetScreen(this.play, this.openMenu));
    this.show(
      new Arcade(
        GAMES[this.slot].name,
        best,
        () => create(petStore.get(), this.play),
        this.play,
        this.openMenu,
      ),
    );
  };

  press(button: Button) {
    if (!this.isOn) return;
    const { screen } = this;
    if (button === "START" && !screen.hasPause) button = "A";
    if (button === "SELECT" && !screen.hasPause) button = "B";
    if (isDirection(button)) this.held = { button, wait: REPEAT_AFTER };
    screen.press(button);
  }

  release(button: Button) {
    if (!this.isOn) return;
    if (this.held?.button === button) this.held = null;
    if (button === "START" && !this.screen.hasPause) button = "A";
    this.screen.release?.(button);
  }

  tap(x: number, y: number) {
    if (this.isOn) this.screen.tap?.(x, y);
  }

  type(key: string) {
    return this.isOn && (this.screen.type?.(key) ?? false);
  }

  shake(strength: number) {
    if (this.isOn) this.screen.shake?.(strength);
  }

  changeVolume(step: number) {
    const { volume } = petStore.get();
    const next = Math.min(MAX_VOLUME, Math.max(0, volume + step));
    petStore.update({ volume: next });
    this.showsVolumeFor = VOLUME_SECONDS;
    this.play("click", 0.7 + next * 0.1);
  }

  /** The switch, which does nothing without batteries. */
  toggle() {
    if (this.isOn) this.isOn = false;
    else if (this.hasPower) this.start(this.openMenu);
  }

  cutPower() {
    this.hasPower = false;
    this.isOn = false;
  }

  private start(next: () => void) {
    this.isOn = true;
    this.show(this.createBoot(next));
  }

  /** Pulls out the cartridge, and changes it for the next one. */
  eject() {
    this.isEjected = true;
    this.isOn = false;
  }

  swap() {
    this.slot = (this.slot + 1) % GAMES.length;
  }

  insert() {
    this.isEjected = false;
    if (this.hasPower) this.start(this.openGame);
  }

  /** Once per frame, so a slow one can't repeat a button that was let go. */
  repeat(seconds: number) {
    const { held, screen } = this;
    if (!this.isOn || !held || !screen.repeats) return;
    held.wait -= Math.min(seconds, MAX_REPEAT_STEP);
    if (held.wait > 0) return;
    held.wait = REPEAT_EVERY;
    screen.press(held.button);
  }

  update(seconds: number) {
    const { screen } = this;
    this.showsVolumeFor -= seconds;
    if (this.isOn) {
      screen.update(seconds);
      this.screen.draw(this.lcd);
      if (this.showsVolumeFor > 0) this.drawVolume();
    } else this.lcd.clear();

    const status = this.isOn
      ? this.screen.status
      : `Off${this.isEjected ? ", no cartridge" : ""}`;
    if (status === this.status) return;
    this.status = status;
    this.options.onStatus(status);
  }

  private drawVolume() {
    const { lcd } = this;
    const { volume } = petStore.get();
    lcd.box(49, 60, 62, 21, LIGHT);
    lcd.box(50, 61, 60, 19, INK);
    lcd.sprite(ICONS.volume, 56, 67, { color: LIGHT });
    for (let index = 0; index < MAX_VOLUME; index++) {
      const height = 3 + index * 2;
      const color = index < volume ? LIGHT : "#4b5643";
      lcd.rect(67 + index * 8, 76 - height, 5, height, color);
    }
  }

  private createBoot(next: () => void): Screen {
    let time = 0;
    let hasRung = false;
    return {
      status: "Starting",
      press: next,
      tap: next,
      update: (seconds) => {
        time += seconds;
        if (time > 0.75 && !hasRung) {
          hasRung = true;
          this.play("boot");
        }
        if (time > BOOT_SECONDS) next();
      },
      draw: (lcd) => {
        lcd.clear();
        const fall = Math.min(1, time / 0.7);
        const mood = time > 0.75 && time < 1.3 ? "cuddle" : undefined;
        const y = -10 + (92 + 10) * fall;
        drawPet(lcd, petStore.get(), WIDTH / 2, y, { scale: 2, mood });
      },
    };
  }

  private createMenu(): Screen {
    const SETTINGS = GAMES.length;
    let chosen = this.slot;
    let time = 0;
    const getPlace = (index: number) => ({
      x: index % 2 ? WIDTH / 2 + 1 : 3,
      y: index < 2 ? 3 : TILE_HEIGHT + 5,
    });
    const choose = (index: number) => {
      if (index === chosen) return;
      chosen = index;
      if (index < SETTINGS) this.slot = index;
      time = 0;
      this.play("click");
    };
    const open = () => {
      this.play("select");
      if (chosen === SETTINGS) this.show(this.createSettings());
      else this.openGame();
    };

    return {
      repeats: true,
      get status() {
        return chosen === SETTINGS ? "Settings" : GAMES[chosen].name;
      },
      press: (button) => {
        if (button === "A") return open();
        if (chosen === SETTINGS) {
          if (button === "UP" || button === "LEFT") choose(3);
          return;
        }
        const column = chosen % 2;
        if (button === "LEFT" && column) choose(chosen - 1);
        if (button === "RIGHT")
          choose(column ? Math.min(SETTINGS, chosen + 1) : chosen + 1);
        if (button === "UP" && chosen > 1) choose(chosen - 2);
        if (button === "DOWN") choose(chosen > 1 ? SETTINGS : chosen + 2);
      },
      tap: (x, y) => {
        const top = getPlace(2).y + TILE_HEIGHT;
        const row = y > getPlace(2).y ? 2 : 0;
        if (y > top && x < 120) return;
        choose(y > top ? SETTINGS : row + (x > WIDTH / 2 ? 1 : 0));
        open();
      },
      update: (seconds) => {
        time += seconds;
      },
      draw: (lcd) => {
        const pet = petStore.get();
        lcd.clear();
        GAMES.forEach(({ drawArt }, index) => {
          const { x, y } = getPlace(index);
          const isChosen = index === chosen;
          if (isChosen) lcd.box(x, y, TILE_WIDTH, TILE_HEIGHT, INK);
          drawArt(this.tileArt, pet, isChosen ? time : 0);
          if (!isChosen) fade(this.tileArt);
          paste(lcd, this.tileArt, x + 3, y + 3);
        });

        if (chosen === SETTINGS) lcd.box(139, 124, 17, 17, INK);
        const color = chosen === SETTINGS ? LIGHT : INK;
        lcd.sprite(ICONS.gear, 142, 128, { color });
        if (chosen === SETTINGS) return;
        const { name, best } = GAMES[chosen];
        lcd.text(name, 6, 129);
        if (pet[best] === 0) return;
        lcd.text(pet[best], 130, 129, { align: "right" });
        const width = String(pet[best]).length * 6;
        lcd.sprite(ICONS.cup, 121 - width, 129);
      },
    };
  }

  private createSettings(): Screen {
    const getNames = <Name extends string>(items: Record<Name, unknown>) =>
      Object.keys(items) as Name[];
    const click = () => this.play("select");
    const getRows = (): MenuRow[] => [
      {
        label: "VOLUME",
        value: String(petStore.get().volume),
        change: (step) => this.changeVolume(step),
      },
      stepThrough("CONSOLE", "shell", getNames(SHELLS), click),
      stepThrough("ROOM", "backgroundColor", getNames(BACKGROUNDS), click),
      stepThrough("PET PACE", "carePace", getNames(CARE_PACES), click),
      { label: "SAVE PET", value: "", run: this.options.files.save },
      { label: "LOAD PET", value: "", run: this.options.files.choose },
    ];
    const top = 36;
    let chosen = 0;
    /** Letting go only counts for a press that started here. */
    let isPressed = false;

    return {
      repeats: true,
      get status() {
        const { label, value } = getRows()[chosen];
        return value ? `${label}, ${value}` : label;
      },
      press: (button) => {
        const rows = getRows();
        const { change } = rows[chosen];
        if (button === "B") {
          click();
          this.openMenu();
        } else if (button === "UP" || button === "DOWN") {
          chosen =
            (chosen + (button === "UP" ? rows.length - 1 : 1)) % rows.length;
          this.play("click");
        } else if (change) change(button === "LEFT" ? -1 : 1);
        else if (button === "A") isPressed = true;
      },
      release: (button) => {
        if (button === "A" && isPressed) getRows()[chosen].run?.();
        isPressed = false;
      },
      tap: (x, y) => {
        const row = Math.floor((y - top + 2) / ROW_HEIGHT);
        const target = getRows()[row];
        if (!target) return;
        chosen = row;
        if (target.change) target.change(x < 90 ? -1 : 1);
        // Taps happen when the finger is up again.
        else target.run?.();
      },
      update: () => {},
      draw: (lcd) => {
        lcd.clear();
        lcd.sprite(ICONS.gear, WIDTH / 2 - 6, 14, { color: INK });
        drawRows(lcd, getRows(), chosen, top);
      },
    };
  }
}

const isDirection = (button: Button): button is Direction =>
  button === "UP" ||
  button === "DOWN" ||
  button === "LEFT" ||
  button === "RIGHT";

function paste(lcd: Lcd, art: Lcd, x: number, y: number) {
  for (let row = 0; row < art.height; row++) {
    const start = row * art.width;
    lcd.pixels.set(
      art.pixels.subarray(start, start + art.width),
      (y + row) * lcd.width + x,
    );
  }
}

/** Turns a picture into the shades of an older screen. */
function fade({ pixels }: Lcd) {
  for (let index = 0; index < pixels.length; index++) {
    const pixel = pixels[index];
    const gray =
      ((pixel & 255) * 0.3 +
        ((pixel >> 8) & 255) * 0.59 +
        ((pixel >> 16) & 255) * 0.11) /
      255;
    const red = 58 + gray * 122;
    const green = 70 + gray * 130;
    const blue = 50 + gray * 116;
    pixels[index] = ((255 << 24) | (blue << 16) | (green << 8) | red) >>> 0;
  }
}

/** Plays one round after another, and can pause them. */
class Arcade implements Screen {
  hasPause = true;
  private game: Game;
  private isPaused = false;
  private goesHome = false;
  private isBest = false;
  private hasEnded = false;
  private time = 0;
  private lock = 0;

  constructor(
    private name: string,
    private best: (typeof GAMES)[number]["best"],
    private create: () => Game,
    private play: Play,
    private exit: () => void,
  ) {
    this.game = create();
  }

  get status() {
    const { score } = this.game;
    if (this.hasEnded) {
      const choice = this.goesHome ? "Menu" : "Play again";
      return `Game over, score ${score}. ${choice}`;
    }
    if (this.isPaused) return `Paused. ${this.goesHome ? "Menu" : "Continue"}`;
    return `${this.name}, score ${score}`;
  }

  press(button: Button) {
    const isMenuButton = button === "START" || button === "SELECT";
    if (!this.isPaused && !this.hasEnded) {
      if (!isMenuButton) return this.game.press(button);
      this.isPaused = true;
      this.goesHome = false;
      this.play("select");
      return;
    }
    if (this.lock > 0) return;
    if (button === "LEFT" || button === "RIGHT") {
      this.goesHome = button === "RIGHT";
      this.play("click");
    }
    if (button === "B" && this.hasEnded) return this.exit();
    if (button === "A" || button === "START") return this.confirm();
    // Goes back to where it came from.
    if (this.isPaused && (button === "B" || button === "SELECT"))
      this.isPaused = false;
  }

  private confirm() {
    this.play("select");
    if (this.goesHome) return this.exit();
    this.isPaused = false;
    if (!this.hasEnded) return;
    this.hasEnded = false;
    this.game = this.create();
  }

  release(button: Button) {
    this.game.release?.(button);
  }

  tap(x: number, y: number) {
    if ((!this.isPaused && !this.hasEnded) || this.lock > 0) return;
    if (y < 72 || y > 104) return;
    this.goesHome = x > WIDTH / 2;
    this.confirm();
  }

  shake(strength: number) {
    if (!this.isPaused) this.game.shake?.(strength);
  }

  update(seconds: number) {
    this.time += seconds;
    this.lock -= seconds;
    if (this.isPaused || this.hasEnded) return;
    this.game.update(seconds);
    if (!this.game.isOver) return;
    this.hasEnded = true;
    this.goesHome = false;
    this.lock = LOCK_SECONDS;
    const { score } = this.game;
    this.isBest = score > petStore.get()[this.best];
    if (!this.isBest) return;
    petStore.update({ [this.best]: score });
    this.play("levelUp");
  }

  draw(lcd: Lcd) {
    this.game.draw(lcd);
    if (!this.isPaused && !this.hasEnded) return;

    lcd.shiftY = 0;
    // Every other pixel, like a shadow on an old screen.
    for (let y = 0; y < HEIGHT; y++)
      for (let x = y % 2; x < WIDTH; x += 2) lcd.rect(x, y, 1, 1, INK);

    lcd.box(31, 35, 98, 76, INK);
    lcd.box(32, 36, 96, 74, PAPER);
    const scale = this.game.score > 99_999 ? 1 : 2;
    lcd.text(this.game.score, WIDTH / 2, 43, { align: "center", scale });
    if (this.isBest && this.hasEnded) {
      const lift = Math.round(Math.abs(Math.sin(this.time * 5)) * 3);
      lcd.sprite(STAR, 38, 47 - lift);
      lcd.sprite(STAR, 115, 47 - lift);
    }
    lcd.sprite(ICONS.cup, 57, 62);
    const best = petStore.get()[this.best];
    lcd.text(best, 70, 62, { color: "#4b5643" });

    [this.hasEnded ? ICONS.again : ICONS.play, ICONS.home].forEach(
      (sprite, index) => {
        const isChosen = this.goesHome === (index === 1);
        const x = 41 + index * 41;
        lcd.box(x, 76, 37, 26, isChosen ? INK : "#7c8c6f");
        const lift = isChosen && this.time % 0.8 < 0.4 ? 1 : 0;
        lcd.sprite(sprite, x + 13, 85 - lift, {
          color: isChosen ? LIGHT : INK,
        });
      },
    );
  }
}
