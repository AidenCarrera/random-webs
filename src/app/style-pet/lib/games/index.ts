import { INK, PAPER, type Lcd } from "../lcd";
import type { Pet } from "../pet";
import { drawMiniPet, drawPet } from "../pet-picture";
import { CLOUD, ICONS, STAR } from "../sprites";
import { Digger, drawGem, drawRock } from "./digger";
import type { Game, Play } from "./game";
import { Pinball } from "./pinball";
import { drawBlock, Tower } from "./tower";

export const ART_WIDTH = 70;
export const ART_HEIGHT = 50;

type GameEntry = {
  name: string;
  best: "bestCatch" | "bestTower" | "bestDigger" | "bestPinball";
  /** The pet runs itself, so it's the only one without this. */
  create?: (pet: Pet, play: Play) => Game;
  /** Paints 70 by 50 pixels, for the menu and the cartridge. */
  drawArt: (lcd: Lcd, pet: Pet, time: number) => void;
};

export const GAMES: GameEntry[] = [
  {
    name: "STYLE PET",
    best: "bestCatch",
    drawArt: (lcd, pet, time) => {
      lcd.clear(PAPER);
      lcd.rect(0, 38, ART_WIDTH, 12, "#8a9a7a");
      const hop = Math.abs(Math.sin(time * 4)) * 5;
      drawPet(lcd, pet, 35, 45 - hop, { time: time + 1 });
      lcd.sprite(ICONS.cuddle, 5, 8 + Math.sin(time * 3) * 2);
      lcd.sprite(ICONS.feed, 55, 20 + Math.sin(time * 3 + 2) * 2);
    },
  },
  {
    name: "TOWER",
    best: "bestTower",
    create: (pet, play) => new Tower(pet, play),
    drawArt: (lcd, _, time) => {
      lcd.clear("#7e98a3");
      lcd.sprite(CLOUD, 4, 6, { color: "#c3d0c0" });
      lcd.sprite(CLOUD, 50, 16, { color: "#c3d0c0" });
      const blocks = [
        { x: 19, width: 32 },
        { x: 21, width: 30 },
        { x: 21, width: 26 },
      ];
      blocks.forEach((block, level) =>
        drawBlock(lcd, block, 40 - level * 10, level),
      );
      drawBlock(lcd, { x: 21 + Math.sin(time * 2.4) * 22, width: 26 }, 10, 4);
    },
  },
  {
    name: "DIGGER",
    best: "bestDigger",
    create: (pet, play) => new Digger(pet, play),
    drawArt: (lcd, pet, time) => {
      lcd.clear("#9fb3a8");
      lcd.rect(0, 12, ART_WIDTH, 38, "#a9793f");
      lcd.rect(0, 12, ART_WIDTH, 2, "#7fa05c");
      for (let index = 0; index < 14; index++)
        lcd.rect((index * 29) % 70, 18 + ((index * 17) % 30), 3, 2, "#8a5f2e");
      lcd.rect(27, 12, 16, 33, "#4d3823");
      drawGem(lcd, 57, 35, "#52a8bd", time);
      drawRock(lcd, 6, 24);
      drawMiniPet(lcd, pet, 29, 32 + Math.round(Math.sin(time * 14)));
    },
  },
  {
    name: "PINBALL",
    best: "bestPinball",
    create: (pet, play) => new Pinball(pet, play),
    drawArt: (lcd, _, time) => {
      lcd.clear("#3c4d6b");
      lcd.disc(18, 14, 8, INK);
      lcd.disc(18, 14, 7, "#c43d55");
      lcd.disc(18, 14, 4, "#ec7f94");
      lcd.sprite(STAR, 52, 7);
      const swing = Math.sin(time * 5);
      const y = Math.abs(Math.cos(time * 2.5)) * 20;
      const tip = swing > 0.3 ? 32 : 45;
      for (const side of [-1, 1]) {
        const [from, to] = [35 + side * 27, 35 + side * 7];
        lcd.line(from, 38, to, tip, INK, 7);
        lcd.line(from, 38, to, tip, "#eab308", 5);
      }
      lcd.disc(37, 30 - y, 4, INK);
      lcd.disc(37, 30 - y, 3, "#eceee6");
    },
  },
];
