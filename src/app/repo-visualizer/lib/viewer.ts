import { canvasToBlob } from "@/lib/canvasExport";

import { CameraRig, type Insets, type Size } from "./camera-rig";
import { Film, FILM_SECONDS } from "./film";
import { FRAMES, type FrameName } from "./frame";
import { Overlay, type Item } from "./overlay";
import { Paint, type PaintBy } from "./paint";
import { Runner } from "./runner";
import type { Show } from "./show";
import { Stage } from "./stage";
import { TITLE_SPACE, Titles } from "./titles";
import type { Folder } from "./tree";

/** Longer stalls slow the show down instead of making it jump. */
const MAX_FRAME_SECONDS = 0.25;
const MAX_DENSITY = 2;
const PHOTO_DENSITY = 2;
const FILM_DENSITY = 4 / 3;

/** How long the finished tree stays at the end of a film. */
const ENDING_SECONDS = 3.5;
/** How long to keep drawing after the last change. */
const AWAKE_SECONDS = 2;

/** Slower than this for a while means fewer pixels, but never blurry ones. */
const SLOW_FRAME = 1 / 32;
const MIN_DENSITY = 0.75;

export type Look = {
  by: PaintBy;
  spotlight: Paint["spotlight"];
  areNamesShown: boolean;
};

type Shoot = { film: Film; size: Size; ending: number; onDone: () => void };

/** Puts a show on screen, and on pictures and films. */
export class Viewer {
  private readonly rig = new CameraRig();
  private readonly stage: Stage;
  private readonly overlay: Overlay;
  private readonly paint = new Paint();
  private readonly titles: Titles;

  private size: Size = { width: 1, height: 1 };
  private insets: Insets = { top: 0, right: 0, bottom: 0, left: 0 };
  /** Lowered on devices that can't keep up. */
  private quality = 1;
  private frameSeconds = 1 / 60;
  private awake = AWAKE_SECONDS;
  private animation = 0;
  private lastTime = 0;
  private shoot: Shoot | null = null;

  constructor(
    private readonly show: Show,
    canvas: HTMLCanvasElement,
    labels: HTMLCanvasElement,
    private readonly onFrame: () => void,
  ) {
    const { fontFamily } = getComputedStyle(labels);
    this.stage = new Stage(canvas, this.rig);
    this.overlay = new Overlay(labels, this.rig, fontFamily, () => this.wake());
    this.titles = new Titles(show.history, fontFamily);
    this.animation = requestAnimationFrame(this.loop);
    canvas.addEventListener("webglcontextrestored", () => this.wake());
  }

  dispose() {
    cancelAnimationFrame(this.animation);
    void this.shoot?.film.stop();
    this.stage.dispose();
  }

  /** Draws for a bit longer. A still picture costs nothing otherwise. */
  wake() {
    this.awake = AWAKE_SECONDS;
  }

  resize(size: Size, insets: Insets) {
    this.size = size;
    this.insets = insets;
    if (!this.shoot) this.fit();
  }

  private fit() {
    const density = Math.min(MAX_DENSITY, devicePixelRatio);
    this.setFrame(this.size, this.insets, density, density * this.quality);
  }

  /** Text is cheap, so its density can stay higher than the tree's. */
  private setFrame(
    size: Size,
    insets: Insets,
    density: number,
    treeDensity = density,
  ) {
    this.rig.resize(size, insets);
    this.show.physics.aspect = this.rig.openAspect;
    this.stage.resize(
      {
        width: Math.round(size.width * treeDensity),
        height: Math.round(size.height * treeDensity),
      },
      treeDensity,
    );
    this.overlay.resize(density);
    this.wake();
  }

  slide(x: number, y: number) {
    this.rig.slide(x, y);
    this.wake();
  }

  /** Zooms toward a point on the page, or else the middle of the tree. */
  zoomBy(factor: number, x?: number, y?: number) {
    const { width, height } = this.size;
    const { top, right, bottom, left } = this.insets;
    const middleX = (left + width - right) / 2;
    const middleY = (top + height - bottom) / 2;
    this.rig.zoomBy(factor, (x ?? middleX) - middleX, (y ?? middleY) - middleY);
    this.wake();
  }

  /** Looks at a folder or person up close, or at the whole tree. */
  focus(subject: Folder | Runner | null) {
    this.rig.focus(subject);
    this.show.follow(subject instanceof Runner ? subject : null);
    this.wake();
  }

  setLook({ by, spotlight, areNamesShown }: Look) {
    this.paint.by = by;
    this.paint.spotlight = spotlight;
    this.overlay.areLabelsShown = areNamesShown;
    this.wake();
  }

  setHighlight(item: Item | null) {
    if (item === this.overlay.highlight) return;
    this.overlay.highlight = item;
    this.wake();
  }

  pick(x: number, y: number, reach: number) {
    return this.overlay.pick(this.show, x, y, reach);
  }

  private loop = (time: number) => {
    this.animation = requestAnimationFrame(this.loop);
    const elapsed = (time - (this.lastTime || time)) / 1000;
    this.lastTime = time;
    const seconds = Math.min(MAX_FRAME_SECONDS, elapsed);
    if (this.shoot || this.show.isMoving) this.wake();
    if (this.awake <= 0) return;
    this.awake -= seconds;

    this.keepUp(elapsed);
    this.draw(seconds);
    if (this.shoot) this.film(this.shoot, seconds);
    this.onFrame();
  };

  /** Trades sharpness for speed when frames take too long. */
  private keepUp(elapsed: number) {
    // Longer gaps come from switching tabs.
    if (elapsed > 0.5 || this.shoot) return;
    this.frameSeconds += (elapsed - this.frameSeconds) * 0.02;
    const density = Math.min(MAX_DENSITY, devicePixelRatio) * this.quality;
    if (this.frameSeconds < SLOW_FRAME || density <= MIN_DENSITY) return;
    this.quality *= 0.8;
    this.frameSeconds = 1 / 60;
    this.fit();
  }

  private draw(seconds: number) {
    const { show, rig, stage, overlay, paint } = this;
    show.update(seconds);
    paint.update(show, seconds);
    rig.update(seconds, show.tree.folders);
    stage.render(show);
    overlay.draw(show, paint.getShares(show), seconds);
  }

  /** Copies the current picture, with titles, onto another canvas. */
  private print(
    context: CanvasRenderingContext2D,
    size: Size,
    density: number,
  ) {
    context.drawImage(this.stage.canvas, 0, 0);
    context.drawImage(this.overlay.canvas, 0, 0);
    context.save();
    context.scale(density, density);
    this.titles.draw(context, size, this.show);
    context.restore();
  }

  async takePhoto(frame: FrameName): Promise<Blob> {
    const size = FRAMES[frame];
    const canvas = document.createElement("canvas");
    canvas.width = size.width * PHOTO_DENSITY;
    canvas.height = size.height * PHOTO_DENSITY;
    const { highlight } = this.overlay;
    this.overlay.highlight = null;
    this.setFrame(size, TITLE_SPACE, PHOTO_DENSITY);
    this.rig.settle(this.show.tree.folders);
    // Twice, since labels fade in.
    this.overlay.draw(this.show, this.paint.getShares(this.show), 1);
    this.draw(0);
    this.print(canvas.getContext("2d")!, size, PHOTO_DENSITY);
    this.overlay.highlight = highlight;
    this.fit();
    return canvasToBlob(canvas);
  }

  /** Films the whole history from the start. Null means it was cancelled. */
  async startFilm(frame: FrameName): Promise<Blob | null> {
    const size = FRAMES[frame];
    // First, since not every browser can record.
    const film = new Film({
      width: size.width * FILM_DENSITY,
      height: size.height * FILM_DENSITY,
    });
    this.setFrame(size, TITLE_SPACE, FILM_DENSITY);
    this.overlay.highlight = null;
    this.focus(null);
    this.show.seek(0);
    this.show.setSpeed(this.show.schedule.total / FILM_SECONDS);
    this.show.play();
    this.rig.settle(this.show.tree.folders);
    return new Promise((resolve) => {
      const onDone = () => {
        const isComplete = this.shoot!.ending <= 0;
        this.shoot = null;
        this.fit();
        void film.stop().then((blob) => resolve(isComplete ? blob : null));
      };
      this.shoot = { film, size, ending: ENDING_SECONDS, onDone };
    });
  }

  cancelFilm() {
    this.shoot?.onDone();
  }

  private film(shoot: Shoot, seconds: number) {
    this.print(shoot.film.context, shoot.size, FILM_DENSITY);
    if (this.show.isFinished) shoot.ending -= seconds;
    if (shoot.ending <= 0) shoot.onDone();
  }
}
