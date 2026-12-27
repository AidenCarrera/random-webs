import type { Button } from "./buttons";
import { INK, LIGHT, type Lcd } from "./lcd";

const PRESS_SECONDS = 0.8;

/** A small picture of the buttons, with one of them being pressed. */
export function drawHint(
  lcd: Lcd,
  button: Button,
  x: number,
  y: number,
  time: number,
) {
  const isDown = time % PRESS_SECONDS > PRESS_SECONDS / 2;

  if (button === "A" || button === "B") {
    lcd.box(x - 14, y - 9, 28, 19, INK);
    for (const [name, left, top] of [
      ["B", x - 7, y + 3],
      ["A", x + 6, y - 3],
    ] as const) {
      if (name !== button) {
        lcd.disc(left, top, 4, "#5d6b53");
        continue;
      }
      if (!isDown) lcd.disc(left, top + 2, 4, "#7d1f3a");
      lcd.disc(
        left,
        top + (isDown ? 1 : -1),
        4,
        isDown ? "#c43d55" : "#ec7f94",
      );
    }
    return;
  }

  lcd.box(x - 11, y - 11, 23, 23, INK);
  lcd.rect(x - 2, y - 8, 5, 17, "#5d6b53");
  lcd.rect(x - 8, y - 2, 17, 5, "#5d6b53");
  const [dx, dy] = {
    UP: [0, -1],
    DOWN: [0, 1],
    LEFT: [-1, 0],
    RIGHT: [1, 0],
    SELECT: [0, 0],
    START: [0, 0],
  }[button];
  lcd.rect(x - 2 + dx * 6, y - 2 + dy * 6, 5, 5, isDown ? "#c43d55" : LIGHT);
}
