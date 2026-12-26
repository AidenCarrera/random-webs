import { beforeEach, describe, expect, it } from "vitest";

import {
  COLUMNS,
  NEW_GAME,
  tick,
  type CatchGame,
} from "../../src/app/style-pet/lib/catch";
import {
  careFor,
  gainExp,
  NEW_PET,
  passTime,
  restorePet,
  rewardCatch,
} from "../../src/app/style-pet/lib/pet";
import { Console } from "../../src/app/style-pet/lib/console";
import { Digger } from "../../src/app/style-pet/lib/games/digger";
import type { Game } from "../../src/app/style-pet/lib/games/game";
import { Pinball } from "../../src/app/style-pet/lib/games/pinball";
import { Tower } from "../../src/app/style-pet/lib/games/tower";
import { petStore } from "../../src/app/style-pet/lib/pet-store";
import { BODY, INKS } from "../../src/app/style-pet/lib/sprites";
import {
  ACCESSORIES,
  getUnlocked,
  HATS,
} from "../../src/app/style-pet/lib/wardrobe";
import { seedRandom } from "./seeded-random";

beforeEach(() => seedRandom(1));

describe("care", () => {
  it("pays more when it was badly needed, and nothing when it wasn't", () => {
    const full = { ...NEW_PET, hunger: 100 };
    expect(careFor(full, "feed").pet).toBe(full);

    const peckish = careFor({ ...NEW_PET, hunger: 80 }, "feed").pet;
    const starving = careFor({ ...NEW_PET, hunger: 0 }, "feed").pet;
    expect(starving.exp).toBeGreaterThan(peckish.exp);
    expect(peckish.hunger).toBe(100);
  });

  it("carries leftover experience through several levels", () => {
    const pet = gainExp({ ...NEW_PET, exp: 90 }, 220);
    expect(pet).toMatchObject({ level: 3, exp: 10 });
  });
});

describe("passTime", () => {
  it("ends a pet that nobody looks after, and rests one that sleeps", () => {
    let pet = NEW_PET;
    for (let i = 0; i < 200; i++) pet = passTime(pet);
    expect(pet.status).toBe("DEAD");

    const asleep = careFor({ ...NEW_PET, energy: 50 }, "sleep").pet;
    expect(asleep).toMatchObject({ status: "SLEEPING", exp: 0 });
    expect(passTime(asleep)).toMatchObject({ energy: 56, exp: 2 });
  });
});

describe("restorePet", () => {
  it("reads saves from before the redesign", () => {
    const old = {
      version: 1,
      hunger: 41,
      happiness: 80,
      energy: 90,
      cleanliness: 85,
      level: 3,
      exp: 20,
      status: "IDLE",
      skin: "lavender",
      hat: "WIZARD",
      accessory: "HALO",
      isMuted: true,
      petName: "MOCHI",
      carePace: "COZY",
      backgroundColor: "PLUM",
    };
    const { version: _, isMuted: __, ...pet } = old;
    expect(restorePet(old)).toEqual({
      ...pet,
      shell: "GRAY",
      volume: 0,
      bestCatch: 0,
      bestTower: 0,
      bestDigger: 0,
      bestPinball: 0,
    });
  });

  it("repairs what it can't use, and refuses what isn't a save", () => {
    const broken = { version: 1, level: 1, hat: "SPACE", hunger: 900 };
    expect(restorePet(broken)).toMatchObject({ hat: "NONE", hunger: 100 });
    expect(restorePet({ version: 1, petName: " " })?.petName).toBe(
      NEW_PET.petName,
    );
    expect(restorePet({ version: 1, petName: "Zoë 🐱" })?.petName).toBe("ZOE");
    expect(restorePet({ level: 3 })).toBeNull();
    expect(restorePet(null)).toBeNull();
    expect(restorePet("hello")).toBeNull();
  });
});

describe("catch", () => {
  const play = (choose: (game: CatchGame) => number, ticks: number) => {
    let game = NEW_GAME;
    for (let i = 0; i < ticks && game.lives > 0; i++)
      game = tick(game, choose(game));
    return game;
  };

  it("can be played forever by someone who's quick", () => {
    const follow = ({ falling }: CatchGame) => {
      const lowest = falling[0];
      if (!lowest) return 0;
      return lowest.isSpider ? (lowest.column + 1) % COLUMNS : lowest.column;
    };
    const game = play(follow, 400);
    expect(game.lives).toBe(3);
    expect(game.score).toBeGreaterThan(100);
  });

  it("ends for someone who stands still", () => {
    expect(play(() => 0, 200).lives).toBe(0);
  });

  it("remembers the best score", () => {
    const { pet, message } = rewardCatch({ ...NEW_PET, bestCatch: 5 }, 9);
    expect(pet.bestCatch).toBe(9);
    expect(message).toContain("NEW BEST");
    expect(rewardCatch(pet, 3).pet.bestCatch).toBe(9);
  });
});

describe("wardrobe", () => {
  it("has clean pixel art for everything", () => {
    for (const { rows } of [
      ...Object.values(HATS),
      ...Object.values(ACCESSORIES),
      BODY,
    ]) {
      expect(new Set(rows.map((row) => row.length)).size).toBeLessThan(2);
      if (rows === BODY.rows) continue;
      for (const ink of rows.join("").replaceAll(".", ""))
        expect(INKS).toHaveProperty(ink);
    }
  });

  it("opens up level by level", () => {
    expect(getUnlocked(HATS, 1)).toEqual(["NONE", "COWBOY", "BEANIE"]);
    expect(getUnlocked(HATS, 6)).toHaveLength(Object.keys(HATS).length);
  });
});

/** Plays until the game is over, or for a few minutes. */
function playGame<AnyGame extends Game>(
  game: AnyGame,
  act: (game: AnyGame, frame: number) => void,
  seconds = 200,
) {
  for (let frame = 0; frame < seconds * 60 && !game.isOver; frame++) {
    act(game, frame);
    game.update(1 / 60);
  }
  return game;
}

describe("tower", () => {
  const create = () => new Tower(NEW_PET, () => {});

  it("keeps its width for good timing, and ends with a miss", () => {
    const game = playGame(create(), (game) => {
      const below = game.blocks[game.blocks.length - 1];
      const isOnTop = Math.abs(game.sliding.x - below.x) <= 2;
      const isFar = Math.abs(game.sliding.x - below.x) > below.width;
      if (game.score < 30 ? isOnTop : isFar) game.press("A");
    });
    expect(game).toMatchObject({ score: 30, isOver: true });
    expect(game.sliding.width).toBe(60);
  });

  it("cuts off what hangs over", () => {
    const game = playGame(
      create(),
      (game) => {
        const offset = game.sliding.x - game.blocks[0].x;
        if (game.score === 0 && Math.abs(offset + 20) < 2) game.press("A");
      },
      3,
    );
    expect(game.score).toBe(1);
    expect(game.blocks[1].width).toBeGreaterThan(36);
    expect(game.blocks[1].width).toBeLessThan(44);
  });
});

describe("digger", () => {
  it("digs down, gets hungry, and ends", () => {
    const game = new Digger(NEW_PET, () => {});
    for (let frame = 0; frame < 120; frame++) game.update(1 / 60);
    expect(game).toMatchObject({ score: 0, energy: 100 });

    playGame(game, (_, frame) => {
      if (frame === 0) game.press("DOWN");
      if (frame === 30) game.release("DOWN");
    });
    expect(game.score).toBeGreaterThan(1);
    expect(game.isOver).toBe(true);
  });

  it("drops a rock on whoever stays below it", () => {
    const game = new Digger(NEW_PET, () => {});
    game.rocks = [{ column: 4, row: -3, state: "FALLING", time: 0, hits: 0 }];
    playGame(game, () => {}, 4);
    expect(game.isOver).toBe(true);
  });
});

describe("pinball", () => {
  it("keeps the balls on the table, and ends without a player", () => {
    for (let round = 0; round < 3; round++) {
      const game = playGame(
        new Pinball(NEW_PET, () => {}),
        ({ balls }) => {
          for (const { x, y } of balls) {
            if (y > 118) continue;
            expect(x).toBeGreaterThan(26);
            expect(x).toBeLessThan(134);
            expect(y).toBeGreaterThan(3);
          }
        },
        600,
      );
      expect(game).toMatchObject({ isOver: true, lives: 0 });
      expect(game.score).toBeGreaterThan(0);
    }
  });

  it("takes a life for the last ball, however quickly it's lost", () => {
    const game = new Pinball(NEW_PET, () => {});
    while (game.balls.length === 0) game.update(1 / 60);
    game.balls.push({ ...game.balls[0] });
    game.balls[0].y = 200;
    game.update(1 / 60);
    expect(game).toMatchObject({ lives: 3, balls: [{}] });
    game.balls[0].y = 200;
    game.update(1 / 60);
    expect(game).toMatchObject({ lives: 2, balls: [] });
  });

  it("moves each flipper with its own direction, and nothing else", () => {
    const game = new Pinball(NEW_PET, () => {});
    const getRaised = () => game.flippers.map(({ isRaised }) => isRaised);
    for (const button of ["A", "B", "UP", "DOWN"] as const) game.press(button);
    expect(getRaised()).toEqual([false, false]);
    game.press("LEFT");
    expect(getRaised()).toEqual([true, false]);
    game.press("RIGHT");
    game.release("LEFT");
    expect(getRaised()).toEqual([false, true]);
  });
});

describe("console", () => {
  const create = () => {
    let status = "";
    const console = new Console({
      files: { save: () => {}, choose: () => {} },
      onStatus: (text) => (status = text),
    });
    const press = (...buttons: Parameters<Console["press"]>[0][]) => {
      for (const button of buttons) {
        console.press(button);
        console.release(button);
        console.update(1 / 60);
      }
      return status;
    };
    return { console, press };
  };

  it("opens every game from the menu, and comes back", () => {
    const { press } = create();
    // The first press skips the start.
    expect(press("A")).toBe("STYLE PET");
    expect(press("A")).toBe("CYBER-KITY: feed 70");
    expect(press("B", "RIGHT")).toBe("TOWER");
    expect(press("A")).toBe("TOWER, score 0");
    expect(press("START")).toBe("Paused. Continue");
    expect(press("RIGHT", "A", "DOWN")).toBe("PINBALL");
    expect(press("LEFT", "A")).toBe("DIGGER, score 0");
    expect(press("SELECT", "RIGHT", "START", "DOWN")).toBe("Settings");
  });

  it("writes a name with the buttons and with a keyboard", () => {
    const { console, press } = create();
    press("A", "A", "LEFT", "A", "A");
    expect(press("B")).toBe("Name: CYBER-KIT");
    expect(press("LEFT", "UP")).toBe("Name: CYBER-KIU");
    expect(console.type("é")).toBe(true);
    expect(console.type("Backspace")).toBe(false);
    expect(press("START", "B")).toContain("CYBER-KIE:");
    expect(petStore.get().petName).toBe("CYBER-KIE");
    expect(console.type("a")).toBe(false);
  });

  it("needs its batteries, and starts the next cartridge", () => {
    const { console, press } = create();
    console.cutPower();
    console.toggle();
    expect(press("A")).toBe("Off");
    console.hasPower = true;
    console.eject();
    console.swap();
    expect(press("A")).toBe("Off, no cartridge");
    console.insert();
    expect(press("A")).toBe("TOWER, score 0");
  });
});
