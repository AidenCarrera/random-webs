import { drawCat } from "./cat";
import { ROOM_HEIGHT, ROOM_WIDTH, type Room, type Weather } from "./rooms";
import { drawSteam, drawWeather } from "./weather";

const PIXEL_COUNT = ROOM_WIDTH * ROOM_HEIGHT;
const DISSOLVE_SECONDS = 0.6;

/** How far away a lamp seems half as bright. */
const LAMP_REACH = 55;
/** Extra light on the lampshade, so other lamps hardly matter there. */
const SHADE_GLOW = 36;
const LAMP_EASE = 9;
/** Lamps that are switched on together light up one after another. */
const SECONDS_BETWEEN_LAMPS = 0.3;
const LIGHT_STEPS = 14;

/** Which pixels of every 4 x 4 block change first, to blend without a blur. */
const DITHER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(
  (turn) => (turn + 0.5) / 16,
);

const ditherAt = (x: number, y: number) => DITHER[(y % 4) * 4 + (x % 4)];

export type SceneState = {
  room: Room;
  weather: Weather;
  /** Whether each of the room's lamps is on. */
  lamps: boolean[];
  isCatAsleep: boolean;
  isCatPurring: boolean;
};

type Layers = {
  /** The street outside. */
  view: HTMLImageElement;
  /** Everything else, with see-through windows. */
  interior: ImageData;
};

const createLayer = () =>
  new OffscreenCanvas(ROOM_WIDTH, ROOM_HEIGHT).getContext("2d")!;

async function loadImage(name: string) {
  const image = new Image();
  image.src = `/lofi-pixel-study/rooms/${name}.webp`;
  await image.decode();
  return image;
}

async function loadLayers({ id }: Room): Promise<Layers> {
  const [view, interior] = await Promise.all([
    loadImage(`${id}-view`),
    loadImage(`${id}-room`),
  ]);
  const layer = createLayer();
  layer.drawImage(interior, 0, 0);
  return {
    view,
    interior: layer.getImageData(0, 0, ROOM_WIDTH, ROOM_HEIGHT),
  };
}

/** Draws a room at the size of its art and lights it with its lamps. */
export class Scene {
  private context: CanvasRenderingContext2D;
  private litInterior = createLayer();
  private light = new Float32Array(PIXEL_COUNT);

  private requestedRoom: Room | null = null;
  private shown: (Layers & { room: Room }) | null = null;
  private previousFrame = new Uint32Array(PIXEL_COUNT);
  private dissolved = 1;

  /** How far each lamp has lit up, from 0 to 1. */
  private levels: number[] = [];
  private sinceLastLamp = 0;

  constructor(canvas: HTMLCanvasElement) {
    canvas.width = ROOM_WIDTH;
    canvas.height = ROOM_HEIGHT;
    this.context = canvas.getContext("2d", { willReadFrequently: true })!;
  }

  draw(state: SceneState, time: number, seconds: number) {
    const { room, weather, lamps } = state;
    if (room !== this.requestedRoom) void this.enter(room, lamps);
    if (!this.shown) return;
    if (room === this.shown.room) this.switchLamps(lamps, seconds);

    const { context, shown } = this;
    const { hotDrinks, cat } = shown.room;
    context.drawImage(shown.view, 0, 0);
    drawWeather(context, weather, time);
    context.drawImage(this.litInterior.canvas, 0, 0);
    drawSteam(context, hotDrinks, time);
    drawCat(
      context,
      cat,
      {
        isAsleep: state.isCatAsleep,
        isPurring: state.isCatPurring,
        light: this.light[cat.y * ROOM_WIDTH + cat.x],
      },
      time,
    );
    if (this.dissolved < 1) this.dissolve(seconds);
  }

  private async enter(room: Room, lamps: boolean[]) {
    this.requestedRoom = room;
    try {
      const layers = await loadLayers(room);
      // Another room may have been picked while this one loaded.
      if (this.requestedRoom !== room) return;

      this.previousFrame = new Uint32Array(this.readFrame().data.buffer);
      this.dissolved = 0;
      this.shown = { ...layers, room };
      this.levels = lamps.map(Number);
      this.relight();
    } catch (error) {
      console.error(`Failed to load ${room.name}:`, error);
    }
  }

  private readFrame() {
    return this.context.getImageData(0, 0, ROOM_WIDTH, ROOM_HEIGHT);
  }

  private dissolve(seconds: number) {
    this.dissolved += seconds / DISSOLVE_SECONDS;
    const frame = this.readFrame();
    const pixels = new Uint32Array(frame.data.buffer);
    for (let y = 0; y < ROOM_HEIGHT; y++) {
      for (let x = 0; x < ROOM_WIDTH; x++) {
        if (ditherAt(x, y) < this.dissolved) continue;
        const pixel = y * ROOM_WIDTH + x;
        pixels[pixel] = this.previousFrame[pixel];
      }
    }
    this.context.putImageData(frame, 0, 0);
  }

  private switchLamps(lamps: boolean[], seconds: number) {
    this.sinceLastLamp += seconds;
    const levels = this.levels.map((level, index) => {
      const target = lamps[index] ? 1 : 0;
      if (level === 0 && target === 1) {
        if (this.sinceLastLamp < SECONDS_BETWEEN_LAMPS) return 0;
        this.sinceLastLamp = 0;
      }
      if (Math.abs(target - level) < 0.02) return target;
      return level + (target - level) * Math.min(1, seconds * LAMP_EASE);
    });

    const hasChanged = levels.some((level, i) => level !== this.levels[i]);
    this.levels = levels;
    if (hasChanged) this.relight();
  }

  /** Scales every pixel by the share of its light that's switched on. */
  private relight() {
    const { interior, room } = this.shown!;
    const { lamps, daylight } = room;
    const lit = new ImageData(ROOM_WIDTH, ROOM_HEIGHT);

    for (let y = 0; y < ROOM_HEIGHT; y++) {
      for (let x = 0; x < ROOM_WIDTH; x++) {
        let possible = 0;
        let actual = 0;
        for (let i = 0; i < lamps.length; i++) {
          const lamp = lamps[i];
          const distance = Math.hypot(x - lamp.x, y - lamp.y);
          const spread = lamp.size / (1 + (distance / LAMP_REACH) ** 2);
          const shade = SHADE_GLOW / (1 + (distance / lamp.size) ** 7);
          const glow = spread + shade;
          possible += glow;
          actual += glow * this.levels[i];
        }

        const pixel = y * ROOM_WIDTH + x;
        const light = (daylight + actual) / (daylight + possible);
        this.light[pixel] = light;

        const offset = pixel * 4;
        const [red, green, blue, alpha] = interior.data.subarray(offset);
        if (alpha < 255) {
          // A lamp's beam on the glass, which goes out with it.
          const beam = alpha * (actual / possible);
          lit.data.set([red, green, blue, beam], offset);
          continue;
        }
        // Steps of light keep to few colors, like the art. Shadows turn blue.
        const step =
          Math.floor(light * LIGHT_STEPS + ditherAt(x, y)) / LIGHT_STEPS;
        lit.data.set(
          [red * step ** 1.15, green * step ** 1.12, blue * step ** 0.8, 255],
          offset,
        );
      }
    }
    this.litInterior.putImageData(lit, 0, 0);
  }
}
