/**
 * Where everything sits, in pixels. Boxes are [left, top, width, height], and
 * round parts are [center x, center y, radius].
 *
 * src/app/morse-code/styles.module.css places the real controls at these same
 * coordinates, so change both together.
 */
export const LAYOUTS = {
  desktop: {
    width: 1000,
    height: 860,
    frame: 30,
    trim: 1,
    screw: { inset: 50, radius: 8.5 },
    nameplate: [310, 54, 380, 86],
    paper: [66, 226, 416, 180],
    display: [518, 226, 416, 180],
    strip: [66, 440, 868, 58],
    desk: [62, 530, 876, 268],
    bulb: { x: 168, y: 676, scale: 1 },
    knobs: [
      [328, 650, 38],
      [672, 650, 38],
    ],
    transmitButton: [392, 588, 216, 72],
    sheetButton: [412, 690, 176, 44],
    key: [832, 664, 84],
  },
  mobile: {
    width: 390,
    height: 720,
    frame: 15,
    trim: 0.75,
    screw: { inset: 26, radius: 5 },
    nameplate: [75, 26, 240, 54],
    paper: [30, 134, 330, 100],
    display: [30, 266, 330, 92],
    strip: [30, 372, 330, 34],
    desk: [26, 422, 338, 272],
    bulb: { x: 80, y: 508, scale: 0.72 },
    knobs: [
      [62, 632, 24],
      [122, 632, 24],
    ],
    transmitButton: [148, 444, 200, 52],
    sheetButton: [148, 510, 200, 34],
    key: [254, 622, 60],
  },
};
