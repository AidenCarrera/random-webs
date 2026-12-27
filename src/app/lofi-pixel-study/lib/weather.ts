import { ROOM_HEIGHT, ROOM_WIDTH, type Point, type Weather } from "./rooms";

const STEAM_HEIGHT = 12;

const DROPS = Array.from({ length: 300 }, () => ({
  x: Math.floor(Math.random() * ROOM_WIDTH),
  y: Math.random() * ROOM_HEIGHT,
  /** Closer ones fall faster and look bigger. */
  closeness: Math.random(),
}));

/** Covers the whole room, whose walls and furniture then go on top. */
export function drawWeather(
  context: CanvasRenderingContext2D,
  weather: Weather,
  time: number,
) {
  if (weather === "clear") return;
  const isRain = weather === "rain";

  context.fillStyle = isRain ? "rgb(18 28 66 / 0.3)" : "rgb(190 204 238 / 0.2)";
  context.fillRect(0, 0, ROOM_WIDTH, ROOM_HEIGHT);

  for (const { x, y, closeness } of DROPS) {
    const speed = isRain ? 150 + closeness * 130 : 7 + closeness * 15;
    const width = !isRain && closeness > 0.8 ? 2 : 1;
    const length = isRain ? 3 + Math.round(closeness * 6) : width;
    const top = ((y + time * speed) % (ROOM_HEIGHT + length)) - length;
    const sway = isRain ? 0 : Math.sin(time * 0.8 + y) * (1 + closeness * 3);
    const opacity = isRain ? 0.12 + closeness * 0.4 : 0.5 + closeness * 0.5;

    context.fillStyle = `rgb(205 226 255 / ${opacity})`;
    context.fillRect(Math.round(x + sway), Math.floor(top), width, length);
  }
}

export function drawSteam(
  context: CanvasRenderingContext2D,
  hotDrinks: Point[],
  time: number,
) {
  for (const { x, y } of hotDrinks) {
    for (let height = 0; height < STEAM_HEIGHT; height++) {
      const sway = Math.sin(time * 1.7 - height * 0.55 + x) * (height / 7);
      const opacity = 0.42 * (1 - height / STEAM_HEIGHT);
      context.fillStyle = `rgb(255 238 220 / ${opacity})`;
      context.fillRect(Math.round(x + sway), y - height, 1, 1);
    }
  }
}
