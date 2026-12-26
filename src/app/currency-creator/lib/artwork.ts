import { ring, TURN, weave, type Place } from "./guilloche.ts";
import { INKS } from "./inks.ts";
import {
  createRandom,
  getAmount,
  getBank,
  getFigures,
  getSerial,
  type Note,
  type Pattern,
} from "./note.ts";

/** Everything is drawn in these units, whatever size the canvas is. */
export const WIDTH = 2048;
export const HEIGHT = 980;

/** Where the portrait goes, as left, top, width, and height. */
export const FACE_BOX = [1096, 50, 768, 930] as const;
const FOIL_X = 1880;
const FOIL_WIDTH = 92;
/** Bare paper up to here. */
const PRINT_START = 300;
const ROSETTE: [number, number] = [776, 520];

type Context = CanvasRenderingContext2D;
export type Fonts = { display: string; text: string };
type Side = "front" | "back";

/** Ink channels: red is dark ink, green changes color, and blue is foil. */
const DARK = "#f00";
const SHIFTING = "#0f0";
const FOIL = "#00f";

function clear(context: Context, color: string) {
  const { canvas } = context;
  context.setTransform(
    canvas.width / WIDTH,
    0,
    0,
    canvas.height / HEIGHT,
    0,
    0,
  );
  context.globalCompositeOperation = "source-over";
  context.globalAlpha = 1;
  context.textAlign = "left";
  context.fillStyle = color;
  context.fillRect(0, 0, WIDTH, HEIGHT);
  context.lineJoin = "round";
}

/** Numbers on top of rosettes, which need a pale edge. The first is biggest. */
const NUMBERS = {
  front: [{ x: 326, y: 900, size: 330, room: 730 }],
  back: [
    { x: 1060, y: 610, size: 380, room: 940 },
    { x: 250, y: 244, size: 96, room: 230 },
    { x: 250, y: 804, size: 96, room: 230 },
  ],
};

/** Writes as large as fits, up to a size. */
function write(
  context: Context,
  text: string,
  x: number,
  y: number,
  { font, size, room }: { font: string; size: number; room: number },
) {
  context.font = `${size}px ${font}`;
  const { width } = context.measureText(text);
  context.font = `${size * Math.min(1, room / Math.max(1, width))}px ${font}`;
  context.fillText(text, x, y);
}

/** Long amounts go on two lines instead of shrinking to nothing. */
function writeAmount(
  context: Context,
  text: string,
  x: number,
  y: number,
  fit: { font: string; size: number; room: number },
) {
  const { font, size, room } = fit;
  context.font = `${size}px ${font}`;
  const middle = text.length / 2;
  const space = [...text.matchAll(/ /g)]
    .map(({ index }) => index)
    .toSorted((a, b) => Math.abs(a - middle) - Math.abs(b - middle))[0];
  if (space === undefined || context.measureText(text).width < room * 1.5) {
    write(context, text, x, y, fit);
    return;
  }
  const half = { font, size: size * 0.7, room };
  write(context, text.slice(0, space), x, y - size * 0.6, half);
  write(context, text.slice(space + 1), x, y + size * 0.17, half);
}

/** The three background colors, side by side, fading in from the bare paper. */
function createIris(context: Context, colors: string[], side: Side) {
  const [start, end] = side === "front" ? [0, WIDTH] : [WIDTH, 0];
  const iris = context.createLinearGradient(start, 0, end, 0);
  iris.addColorStop(0, `${colors[0]}00`);
  iris.addColorStop(PRINT_START / WIDTH - 0.04, `${colors[0]}00`);
  iris.addColorStop(PRINT_START / WIDTH + 0.06, colors[0]);
  iris.addColorStop(0.56, colors[1]);
  iris.addColorStop(1, colors[2]);
  return iris;
}

/** Two families of waves whose crossings make the shimmer of watered silk. */
function drawField(context: Context, note: Note, side: Side) {
  const random = createRandom(note.plate + (side === "front" ? 2 : 3));
  const { iris } = INKS[note.ink];
  context.strokeStyle = createIris(context, iris, side);
  context.lineWidth = 1.5;
  for (const direction of [1, -1]) {
    const length = 0.0032 + random() * 0.0026;
    const lean = (0.006 + random() * 0.006) * direction;
    const phase = random() * TURN;
    context.beginPath();
    for (let row = -60; row < HEIGHT + 60; row += 10) {
      for (let x = 0; x <= WIDTH; x += 16) {
        const y =
          row +
          Math.sin(x * length + row * lean + phase) * note.waves +
          Math.sin(x * length * 2.3 - row * lean * 1.7) * note.waves * 0.35;
        if (x === 0) context.moveTo(x, y);
        else context.lineTo(x, y);
      }
    }
    context.stroke();
  }
}

type RosetteOptions = { center: [number, number]; size: number; seed: number };

/** Rings of woven strands, each with its own count of petals. */
function drawRosette(
  context: Context,
  colors: readonly string[],
  { petals, depth, weave: tightness }: Pattern,
  { center, size, seed }: RosetteOptions,
) {
  const random = createRandom(seed);
  const pick = (options: number[]) =>
    options[Math.floor(random() * options.length)];
  const edges = [0.1, 0.26, 0.44, 0.62, 0.82, 1];
  edges.slice(1).forEach((outer, index) => {
    const inner = edges[index] - 0.05;
    const cut = (depth / 100) * (0.25 + random() * 0.75);
    const swings = pick(index < 2 ? [1, 2, 3] : [3, 4, 5, 6]);
    // Whole numbers, or the ends of the ring wouldn't meet.
    const waves = petals * Math.max(1, Math.round((swings * tightness) / 5));
    context.strokeStyle = colors[index % colors.length];
    // Paler towards the edge, where there's writing on top.
    context.globalAlpha = size > 200 ? 1 - index * 0.17 : 1;
    context.lineWidth = size > 200 ? 1.9 : 1.5;
    weave(
      context,
      ring(center, inner * size, outer * size, petals, index % 2 ? cut : -cut),
      { waves, strands: size > 200 ? 16 : 8 },
    );
  });
  context.globalAlpha = 1;
}

/** Tiny writing that looks like a line until you zoom in. */
function drawMicroprint(
  context: Context,
  text: string,
  [x, y, room]: [number, number, number],
  font: string,
) {
  context.font = `9px ${font}`;
  const { width } = context.measureText(text);
  const count = Math.max(1, Math.floor(room / Math.max(1, width)));
  // Spread out, so the line ends with a whole word.
  for (let index = 0; index < count; index++) {
    context.fillText(text, x + (index * room) / count, y);
  }
}

/** A quick scrawl that rises for tall letters and dips for hanging ones. */
function drawSignature(context: Context, name: string, x: number, y: number) {
  const letters = [...(name.trim().toLowerCase() || "x")].slice(0, 14);
  context.beginPath();
  context.moveTo(x - 10, y - 30);
  // The first letter is a big sweep down and around.
  context.bezierCurveTo(x + 30, y - 92, x + 34, y - 20, x + 4, y + 8);
  context.bezierCurveTo(x - 20, y + 26, x + 8, y - 60, x + 40, y - 6);
  let left = x + 40;
  for (const letter of letters.slice(1)) {
    if ("bdfhklt".includes(letter)) {
      context.bezierCurveTo(left + 26, y - 52, left + 8, y - 66, left + 6, y);
    } else if ("gjpqy".includes(letter)) {
      context.bezierCurveTo(left + 14, y - 22, left + 14, y + 44, left, y + 34);
    } else if ("aeos".includes(letter)) {
      context.bezierCurveTo(left + 22, y - 24, left - 2, y - 22, left + 6, y);
    } else {
      context.quadraticCurveTo(left + 4, y - 22, left + 8, y);
    }
    // Letters shrink into a line, as they do when you sign a lot of notes.
    left += letter === " " ? 26 : 15;
    context.quadraticCurveTo(left - 6, y + 5, left, y - 5);
  }
  context.bezierCurveTo(left + 70, y - 30, left + 30, y + 24, x + 30, y + 24);
  context.stroke();
}

const strip =
  (x: number, width: number): Place =>
  (along, across) => [x + across * width, along * HEIGHT];

export function drawPrint(
  context: Context,
  note: Note,
  side: Side,
  { display }: Fonts,
) {
  const { petals } = INKS[note.ink];
  clear(context, "#fff");
  // Overlapping inks darken each other, like they do on paper.
  context.globalCompositeOperation = "multiply";
  drawField(context, note, side);
  const seed = note.plate;
  if (side === "front") {
    drawRosette(context, petals, note, { center: ROSETTE, size: 520, seed });
  } else {
    drawRosette(context, petals.toReversed(), note, {
      center: [1060, 490],
      size: 560,
      seed: seed + 4,
    });
    drawRosette(context, petals, note, {
      center: [250, 210],
      size: 190,
      seed: seed + 5,
    });
    drawRosette(context, petals, note, {
      center: [250, 770],
      size: 190,
      seed: seed + 6,
    });
  }

  context.globalCompositeOperation = "source-over";
  context.textAlign = side === "front" ? "left" : "center";
  context.fillStyle = context.strokeStyle = "rgb(255 255 255 / 0.8)";
  context.lineWidth = 16;
  for (const { x, y, ...fit } of NUMBERS[side]) {
    write(context, getFigures(note), x, y, { font: display, ...fit });
    context.strokeText(getFigures(note), x, y);
  }
}

export function drawInk(
  context: Context,
  note: Note,
  side: Side,
  { display, text }: Fonts,
) {
  clear(context, "#000");
  // Keeps the channels apart where inks overlap.
  context.globalCompositeOperation = "lighter";
  const value = getFigures(note);
  const amount = getAmount(note);
  const heading = amount.charAt(0).toUpperCase() + amount.slice(1);
  const bank = getBank(note);
  const serial = getSerial(note);
  const tiny = `${amount} · ${bank} · `.toUpperCase();
  context.fillStyle = context.strokeStyle = DARK;

  if (side === "back") {
    context.lineWidth = 2;
    weave(context, strip(26, 14), { waves: 26, strands: 5 });
    write(context, bank, 520, 118, { font: display, size: 62, room: 1080 });
    writeAmount(context, heading, 520, 912, {
      font: display,
      size: 62,
      room: 1080,
    });
    drawMicroprint(context, tiny, [520, 140, 1080], text);
    drawMicroprint(context, tiny, [520, 842, 1080], text);
    context.textAlign = "center";
    NUMBERS.back.forEach(({ x, y, ...fit }, index) => {
      context.fillStyle = index === 0 ? SHIFTING : DARK;
      write(context, value, x, y, { font: display, ...fit });
    });
    return;
  }

  context.lineWidth = 2;
  weave(context, strip(1092, 9), { waves: 34, strands: 4 });
  write(context, bank, 332, 116, { font: display, size: 62, room: 730 });
  drawMicroprint(context, tiny, [332, 138, 730], text);
  writeAmount(context, heading, 332, 214, {
    font: display,
    size: 46,
    room: 730,
  });
  context.font = `21px ${text}`;
  context.fillText("Good wherever somebody takes it.", 334, 256);
  context.lineWidth = 3;
  drawSignature(context, note.bank, 344, 350);
  context.font = `17px ${text}`;
  context.fillText("Head of the bank", 334, 402);
  drawMicroprint(context, tiny, [332, 944, 730], text);

  // Raised bars, for telling notes apart by touch.
  for (let index = 0; index < 6; index++) {
    context.fillRect(24, 380 + index * 40, 46, 9);
  }
  write(context, value, 40, 122, { font: display, size: 84, room: 230 });
  context.font = `32px ${text}`;
  context.fillText(serial, 40, 934);
  context.save();
  context.translate(1996, 940);
  context.rotate(-Math.PI / 2);
  context.fillText(serial, 0, 28);
  context.restore();

  context.fillStyle = SHIFTING;
  const [{ x, y, ...fit }] = NUMBERS.front;
  write(context, value, x, y, { font: display, ...fit });

  context.fillStyle = FOIL;
  context.fillRect(FOIL_X, 0, FOIL_WIDTH, HEIGHT);
}

/** Everything that only glows under the lamp. */
export function drawGlow(context: Context, note: Note, { display }: Fonts) {
  clear(context, "#000");
  context.globalCompositeOperation = "lighter";
  const random = createRandom(note.plate + 7);
  // Silk fibers, scattered while the paper was still wet.
  context.lineWidth = 2.6;
  for (let index = 0; index < 110; index++) {
    const x = random() * WIDTH;
    const y = random() * HEIGHT;
    const angle = random() * TURN;
    const [dx, dy] = [Math.cos(angle) * 22, Math.sin(angle) * 22];
    context.strokeStyle = ["#ff4b4b", "#4b8bff", "#5cff7a"][index % 3];
    context.beginPath();
    context.moveTo(x - dx, y - dy);
    context.quadraticCurveTo(x + dy * 0.6, y - dx * 0.6, x + dx, y + dy);
    context.stroke();
  }
  context.textAlign = "center";
  context.fillStyle = "#eaff5c";
  write(context, note.secret, 700, 560, {
    font: display,
    size: 150,
    room: 1240,
  });
}
