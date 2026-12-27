import { Rain, type Drop, type Weather } from "./rain";
import { drawUmbrella, HANDLE_LENGTH } from "./umbrella";

/** Emojis are drawn once at this size, then stamped. */
const SPRITE_SIZE = 64;
const UMBRELLA_RADIUS = 95;
const FASTEST_SWING = 900;
/** How much of the screen may fill up before the pile falls away. */
const FULL = 0.55;
const COLLAPSE_MS = 900;

export type Scene = {
  emojis: string[][];
  weather: Weather;
  /** For the umbrella, and for letters. */
  color: string;
};

const clamp = (value: number, limit: number) =>
  Math.min(limit, Math.max(-limit, value));

/** Draws what falls on one canvas, and what has landed on another. */
export class Stage {
  private front: CanvasRenderingContext2D;
  private back: CanvasRenderingContext2D;
  private rain = new Rain();
  private sprites = new Map<string, HTMLCanvasElement>();
  private scale = 1;
  private hand: { x: number; y: number } | null = null;
  private umbrella = { x: 0, y: 0, vx: 0, vy: 0, radius: 0, tilt: 0 };
  private isCollapsing = false;

  constructor(front: HTMLCanvasElement, back: HTMLCanvasElement) {
    this.front = front.getContext("2d")!;
    this.back = back.getContext("2d")!;
  }

  /** Clears the canvases, so whatever has piled up starts over. */
  resize() {
    const { clientWidth, clientHeight } = this.front.canvas;
    this.scale = Math.min(window.devicePixelRatio, 2);
    for (const { canvas } of [this.front, this.back]) {
      canvas.width = clientWidth * this.scale;
      canvas.height = clientHeight * this.scale;
    }
    this.sprites.clear();
    this.rain.resize(clientWidth, clientHeight);
  }

  /** Opens the umbrella above a hand, or moves it along. */
  hold(x: number, y: number) {
    const above = { x, y: y - UMBRELLA_RADIUS * HANDLE_LENGTH };
    if (!this.hand) Object.assign(this.umbrella, above);
    this.hand = above;
  }

  letGo() {
    this.hand = null;
  }

  step(seconds: number, { emojis, weather, color }: Scene) {
    this.moveUmbrella(seconds);
    const isPiling = weather.isPiling && !this.isCollapsing;
    const landed = this.rain.step(
      seconds,
      emojis,
      { ...weather, isPiling },
      this.umbrella,
    );
    for (const drop of landed) this.stamp(this.back, drop, color);

    const { fullness } = this.rain;
    if (fullness > FULL || (fullness > 0 && !weather.isPiling)) this.collapse();
    this.draw(color);
  }

  private moveUmbrella(seconds: number) {
    if (seconds === 0) return;
    const { umbrella, hand } = this;
    const ease = (speed: number) => 1 - Math.exp(-speed * seconds);

    const target = hand ? UMBRELLA_RADIUS : 0;
    umbrella.radius += (target - umbrella.radius) * ease(14);
    const { x, y } = hand ?? umbrella;
    umbrella.vx = clamp((x - umbrella.x) / seconds, FASTEST_SWING);
    umbrella.vy = clamp((y - umbrella.y) / seconds, FASTEST_SWING);
    umbrella.x = x;
    umbrella.y = y;
    const lean = (umbrella.vx / FASTEST_SWING) * 0.4;
    umbrella.tilt += (lean - umbrella.tilt) * ease(8);
  }

  private draw(color: string) {
    const { front, scale } = this;
    front.resetTransform();
    front.clearRect(0, 0, front.canvas.width, front.canvas.height);
    for (const drop of this.rain.drops) this.stamp(front, drop, color);

    const { x, y, radius, tilt } = this.umbrella;
    if (radius < 1) return;
    front.setTransform(scale, 0, 0, scale, x * scale, y * scale);
    front.rotate(tilt);
    drawUmbrella(front, radius, color);
  }

  private stamp(context: CanvasRenderingContext2D, drop: Drop, color: string) {
    const { x, y, size, angle } = drop;
    const { scale } = this;
    context.setTransform(scale, 0, 0, scale, x * scale, y * scale);
    context.rotate(angle);
    const sprite = this.getSprite(drop.emoji, color);
    context.drawImage(sprite, -size / 2, -size / 2, size, size);
  }

  private getSprite(emoji: string, color: string) {
    const key = emoji + color;
    const known = this.sprites.get(key);
    if (known) return known;

    const sprite = document.createElement("canvas");
    sprite.width = sprite.height = SPRITE_SIZE * this.scale;
    const context = sprite.getContext("2d")!;
    const { fontFamily } = getComputedStyle(this.front.canvas);
    context.scale(this.scale, this.scale);
    context.font = `700 ${SPRITE_SIZE * 0.72}px ${fontFamily}`;
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillStyle = color;
    context.fillText(emoji, SPRITE_SIZE / 2, SPRITE_SIZE * 0.54);
    this.sprites.set(key, sprite);
    return sprite;
  }

  private collapse() {
    if (this.isCollapsing) return;
    this.isCollapsing = true;
    const { canvas } = this.back;
    const fall = canvas.animate(
      { transform: ["none", "translateY(100%)"] },
      { duration: COLLAPSE_MS, easing: "ease-in" },
    );
    fall.onfinish = () => {
      this.back.resetTransform();
      this.back.clearRect(0, 0, canvas.width, canvas.height);
      this.rain.clearPile();
      this.isCollapsing = false;
    };
  }
}
