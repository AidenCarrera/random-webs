import { INK, LIGHT, WIDTH, type Lcd } from "./lcd";
import type { Pet } from "./pet";
import { petStore } from "./pet-store";
import type { MenuRow } from "./screen";
import { ARROW } from "./sprites";

export const ROW_HEIGHT = 12;

/** A row that steps through the choices for one field of the pet. */
export const stepThrough = <Key extends keyof Pet>(
  label: string,
  key: Key,
  options: Pet[Key][],
  onChange: () => void,
  getName: (option: Pet[Key]) => string = String,
): MenuRow => ({
  label,
  value: getName(petStore.get()[key]),
  change: (step) => {
    const index = options.indexOf(petStore.get()[key]) + step + options.length;
    petStore.update({ [key]: options[index % options.length] });
    onChange();
  },
});

export function drawRows(
  lcd: Lcd,
  rows: MenuRow[],
  chosen: number,
  top: number,
) {
  rows.forEach(({ label, value, change }, index) => {
    const y = top + index * ROW_HEIGHT;
    const isChosen = index === chosen;
    if (isChosen) lcd.box(3, y - 2, WIDTH - 6, ROW_HEIGHT - 1, INK);
    const color = isChosen ? LIGHT : INK;
    lcd.text(label, 8, y, { color });
    lcd.text(value, 104, y, { color, align: "center" });
    if (!isChosen || !change) return;
    lcd.sprite(ARROW, 61, y + 1, { color });
    const mirrored = ARROW.rows.map((row) => [...row].reverse().join(""));
    lcd.sprite({ ...ARROW, rows: mirrored }, 144, y + 1, { color });
  });
}
