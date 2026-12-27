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
    bulb: { x: 880, y: 122, scale: 0.72 },
    knobs: [
      [142, 650, 42],
      [268, 650, 42],
    ],
    transmitButton: [380, 588, 240, 72],
    sheetButton: [404, 690, 192, 44],
    key: [800, 664, 84],
  },
  mobile: {
    width: 390,
    height: 720,
    frame: 15,
    trim: 0.75,
    screw: { inset: 26, radius: 5 },
    nameplate: [42, 28, 232, 54],
    paper: [30, 134, 330, 100],
    display: [30, 266, 330, 92],
    strip: [30, 372, 330, 34],
    desk: [26, 422, 338, 272],
    bulb: { x: 326, y: 73, scale: 0.46 },
    knobs: [
      [76, 590, 28],
      [314, 590, 28],
    ],
    transmitButton: [42, 440, 176, 50],
    sheetButton: [230, 440, 118, 50],
    key: [195, 602, 62],
  },
};
