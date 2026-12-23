import {
  DEFAULT_SETTINGS,
  PALETTES,
  RANGES,
  type PaletteName,
  type Settings,
} from "./settings";

export type Mode = "attract" | "repel";

export type Beam = {
  mode: Mode;
  force: number;
  /** Where the pointer is held, or null while released. */
  at: Point | null;
};

type Point = { x: number; y: number };

type Particle = Point & {
  vx: number;
  vy: number;
  size: number;
  /** From 0 to 1, so a particle has a place in every palette. */
  tint: number;
  /** Recent positions, oldest first. */
  trail: Point[];
};

const CORE = 5;
// Trails remember a position every few frames, up to half a second back.
const TRAIL_INTERVAL = 2;
const TRAIL_POINTS = 16;

// Sized for the smallest particle, and sharp enough for the largest.
const GLOW_SIZE = 16;
const GLOW_SCALE = 6;

// Each color fades into the next through this many in-between shades.
const SHADES = 8;
const FRAMES_PER_COLOR = 120;

const TURN = Math.PI * 2;
const RING_SEGMENTS = 64;
// How far an arm's tail trails its head at full swirl, as a share of the pulse.
const TAIL_LAG = 0.5;

/** From 0 to 1, capped so experimental forces don't draw giant rings. */
function beamStrength(force: number) {
  const { min, max } = RANGES.force;
  return Math.min(1, (force - min) / (max - min));
}

/** Mixes two "#rrggbb" colors. */
function mix(from: string, to: string, amount: number) {
  const channels = [1, 3, 5].map((start) => {
    const [a, b] = [from, to].map((hex) =>
      parseInt(hex.slice(start, start + 2), 16),
    );
    return Math.round(a + (b - a) * amount)
      .toString(16)
      .padStart(2, "0");
  });
  return `#${channels.join("")}`;
}

/** A glowing dot. Reusing one image is far cheaper than blurring every dot. */
function paintGlow(color: string) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = GLOW_SIZE * GLOW_SCALE;

  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.scale(GLOW_SCALE, GLOW_SCALE);
    ctx.fillStyle = ctx.shadowColor = color;
    ctx.shadowBlur = 5 * GLOW_SCALE;
    ctx.beginPath();
    ctx.arc(GLOW_SIZE / 2, GLOW_SIZE / 2, 1, 0, Math.PI * 2);
    ctx.fill();
  }
  return canvas;
}

const wrapAround = (value: number, limit: number) =>
  ((value % limit) + limit) % limit;

/** The particles, how the beam pushes them around, and how both are drawn. */
export class Field {
  private particles: Particle[] = [];
  private palette: PaletteName | null = null;
  private glows: { color: string; dot: HTMLCanvasElement }[] = [];
  private width = 0;
  private height = 0;
  private pulse = 0;
  private framesSinceTrail = 0;
  /** How many colors along the palette everything has moved. */
  private colorShift = 0;

  resize(width: number, height: number) {
    this.width = width;
    this.height = height;
  }

  setCount(count: number) {
    while (this.particles.length < count) {
      this.particles.push({
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        vx: (Math.random() - 0.5) * 2,
        vy: (Math.random() - 0.5) * 2,
        size: Math.random() * 2 + 1,
        tint: Math.random(),
        trail: [],
      });
    }
    this.particles.length = count;
  }

  /** `frames` is the time to advance, in 60 Hz frames. */
  step(frames: number, { mode, force, at }: Beam, settings: Settings) {
    const { width, height } = this;
    const pull = mode === "attract" ? force : -force;
    const swirl = settings.swirl / 100;
    const drag = (1 - settings.friction / 100) ** frames;

    const trailLength = Math.round((settings.trails / 100) * TRAIL_POINTS);

    // Rings speed up with force and slow down with friction, like particles.
    const pulseSpeed =
      (0.016 + beamStrength(force) * 0.02) * (1.1 - settings.friction / 20);
    this.pulse = (this.pulse + pulseSpeed * frames) % 1;
    this.framesSinceTrail += frames;
    if (settings.changingColors) this.colorShift += frames / FRAMES_PER_COLOR;
    const extendsTrails = this.framesSinceTrail >= TRAIL_INTERVAL;
    if (extendsTrails) this.framesSinceTrail = 0;

    for (const p of this.particles) {
      if (extendsTrails) {
        p.trail.push({ x: p.x, y: p.y });
        p.trail.splice(0, p.trail.length - trailLength);
      }

      if (at) {
        const dx = at.x - p.x;
        const dy = at.y - p.y;
        const distance = Math.hypot(dx, dy);

        if (distance < settings.reach && distance > CORE) {
          // Inverse square, plus one power to normalize dx and dy.
          const push = (pull * frames) / distance ** 3;
          p.vx += (dx - dy * swirl) * push;
          p.vy += (dy + dx * swirl) * push;
        }
      }

      p.vx *= drag;
      p.vy *= drag;
      p.x += p.vx * frames;
      p.y += p.vy * frames;

      if (settings.wrap) {
        const x = wrapAround(p.x, width);
        const y = wrapAround(p.y, height);
        // Otherwise the trail would streak across the whole screen.
        if (x !== p.x || y !== p.y) p.trail = [];
        p.x = x;
        p.y = y;
      } else {
        if (p.x < 0 || p.x > width) p.vx *= -1;
        if (p.y < 0 || p.y > height) p.vy *= -1;
        p.x = Math.max(0, Math.min(width, p.x));
        p.y = Math.max(0, Math.min(height, p.y));
      }
    }
  }

  draw(ctx: CanvasRenderingContext2D, beam: Beam, settings: Settings) {
    const palette = PALETTES[settings.palette];
    if (settings.palette !== this.palette) {
      this.palette = settings.palette;
      this.glows = palette.flatMap((from, index) => {
        const to = palette[(index + 1) % palette.length];
        return Array.from({ length: SHADES }, (_, shade) => {
          const color = mix(from, to, shade / SHADES);
          return { color, dot: paintGlow(color) };
        });
      });
    }

    ctx.clearRect(0, 0, this.width, this.height);
    this.drawBeam(ctx, beam, settings);

    for (const particle of this.particles) {
      const { x, y, tint } = particle;
      const size = (particle.size * settings.size) / 100;
      const place = tint * palette.length;
      const shade = settings.changingColors
        ? Math.floor((place + this.colorShift) * SHADES) % this.glows.length
        : Math.floor(place) * SHADES;
      const { color, dot } = this.glows[shade];

      this.drawTrail(ctx, particle, size, color);
      const span = GLOW_SIZE * size;
      ctx.drawImage(dot, x - span / 2, y - span / 2, span, span);
    }
  }

  private drawTrail(
    ctx: CanvasRenderingContext2D,
    { x, y, trail }: Particle,
    size: number,
    color: string,
  ) {
    if (trail.length === 0) return;

    const [oldest] = trail;
    const fade = ctx.createLinearGradient(oldest.x, oldest.y, x, y);
    fade.addColorStop(0, `${color}00`);
    fade.addColorStop(1, `${color}b0`);

    ctx.strokeStyle = fade;
    ctx.lineWidth = size * 1.5;
    ctx.beginPath();
    for (const point of trail) ctx.lineTo(point.x, point.y);
    ctx.lineTo(x, y);
    ctx.stroke();
  }

  /**
   * Rings that close in while attracting and spread out while repelling. Swirl
   * opens them into arms that spiral the same way as the particles, reach
   * widens them, size thickens them, and trails add more of them.
   */
  private drawBeam(
    ctx: CanvasRenderingContext2D,
    { mode, force, at }: Beam,
    settings: Settings,
  ) {
    if (!at) return;

    const attract = mode === "attract";
    const swirl = settings.swirl / 100;
    const strength = beamStrength(force);
    const maxRadius =
      (40 + strength * 140) * (settings.reach / DEFAULT_SETTINGS.reach);
    const rings = 3 + Math.round((settings.trails / 100) * 3);
    // Brighter with swirl to make up for the faded tails.
    const brightness = (0.03 + strength * 0.07) * (1 + swirl);

    const color = attract ? "#ffffff" : "#ff00ff";
    // Fades quickly so the gap where a ring opens never shows as a hard edge.
    const tailAlpha = Math.round(255 * (1 - swirl) ** 3)
      .toString(16)
      .padStart(2, "0");

    ctx.save();
    ctx.translate(at.x, at.y);
    // Particles swirl counterclockwise when attracted and clockwise otherwise.
    if (attract) ctx.scale(1, -1);
    ctx.lineWidth = (0.75 * settings.size) / 100;
    for (let ring = 0; ring < rings; ring++) {
      const phase = (this.pulse + ring / rings) % 1;
      const head = phase * swirl * TURN;

      const fade = ctx.createConicGradient(head, 0, 0);
      fade.addColorStop(0, `${color}${tailAlpha}`);
      fade.addColorStop(1, color);
      ctx.strokeStyle = fade;
      ctx.globalAlpha = brightness * (1 - Math.abs(phase - 0.5) * 2);
      ctx.beginPath();
      for (let segment = 0; segment <= RING_SEGMENTS; segment++) {
        const behind = segment / RING_SEGMENTS;
        const progress = phase - behind * swirl * TAIL_LAG;
        const reach = attract ? 1 - progress : Math.max(0, progress);
        const radius = maxRadius * reach + 6;
        const angle = head - behind * TURN;
        ctx.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
}
