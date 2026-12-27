import {
  CanvasTexture,
  Color,
  DataTexture,
  DoubleSide,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";

import {
  drawGlow,
  drawInk,
  drawPrint,
  HEIGHT,
  WIDTH,
  type Fonts,
} from "./artwork";
import { FACE_HEIGHT, FACE_WIDTH } from "./face";
import { INKS } from "./inks";
import type { Note } from "./note";
import {
  NOTE_FRAGMENT,
  NOTE_VERTEX,
  SHADOW_FRAGMENT,
  SHADOW_VERTEX,
} from "./shaders";
import { Spring } from "./spring";

/** The note in scene units: one high. */
const NOTE_WIDTH = WIDTH / HEIGHT;
const FIELD_OF_VIEW = 26;
/** Room around the note, so tilted corners stay in view. */
const MARGIN = 1.2;
const MAX_ZOOM = 9;
export const CLOSE_ZOOM = 4;
const MAX_PIXEL_RATIO = 2;
const EXPORT_WIDTH = 2400;

/** What each kind of sheet shows, so the others can stay as they are. */
const SHOWN = {
  print: ["value", "ink", "petals", "depth", "weave", "waves", "plate"],
  ink: ["bank", "value", "unit", "plate"],
  glow: ["secret", "plate"],
} satisfies Record<string, (keyof Note)[]>;

type Sheet = { context: CanvasRenderingContext2D; texture: CanvasTexture };

export class NoteScene {
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(FIELD_OF_VIEW, 1, 0.1, 50);
  private material: ShaderMaterial;
  private shadow: ShaderMaterial;
  private note: Mesh;
  private shadowMesh: Mesh;
  private sheets: Record<
    "frontPrint" | "frontInk" | "backPrint" | "backInk" | "glow",
    Sheet
  >;
  private face = new DataTexture(
    new Uint8Array(FACE_WIDTH * FACE_HEIGHT * 4),
    FACE_WIDTH,
    FACE_HEIGHT,
  );
  private turnX = new Spring(0);
  private turnY = new Spring(0);
  private bend = new Spring(0.05);
  private zoom = new Spring(1);
  private panX = new Spring(0);
  private panY = new Spring(0);
  private lamp = new Spring(0);
  private drawn: Note | null = null;
  private isHeld = false;
  private seconds = 0;

  constructor(
    private canvas: HTMLCanvasElement,
    private options: { fonts: Fonts; isCalm: boolean; isSmall: boolean },
  ) {
    this.renderer = new WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
    });
    const { maxTextureSize } = this.renderer.capabilities;
    const width = Math.min(maxTextureSize, options.isSmall ? 2560 : 4096);
    const createSheet = (sheetWidth: number): Sheet => {
      const sheet = document.createElement("canvas");
      sheet.width = sheetWidth;
      sheet.height = Math.round((sheetWidth * HEIGHT) / WIDTH);
      const texture = new CanvasTexture(sheet);
      texture.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
      return { context: sheet.getContext("2d")!, texture };
    };
    this.sheets = {
      frontPrint: createSheet(width),
      frontInk: createSheet(width),
      backPrint: createSheet(width),
      backInk: createSheet(width),
      glow: createSheet(2048),
    };
    this.face.minFilter = LinearMipmapLinearFilter;
    this.face.magFilter = LinearFilter;
    this.face.generateMipmaps = true;

    const { frontPrint, frontInk, backPrint, backInk, glow } = this.sheets;
    this.material = new ShaderMaterial({
      vertexShader: NOTE_VERTEX,
      fragmentShader: NOTE_FRAGMENT,
      side: DoubleSide,
      // It isn't, but only see-through things get drawn in order.
      transparent: true,
      uniforms: {
        uBend: { value: new Vector2() },
        uFrontPrint: { value: frontPrint.texture },
        uFrontInk: { value: frontInk.texture },
        uBackPrint: { value: backPrint.texture },
        uBackInk: { value: backInk.texture },
        uGlow: { value: glow.texture },
        uFace: { value: this.face },
        uDark: { value: new Vector3() },
        uShiftA: { value: new Vector3() },
        uShiftB: { value: new Vector3() },
        uLamp: { value: 0 },
      },
    });
    this.note = new Mesh(
      new PlaneGeometry(NOTE_WIDTH, 1, 48, 12),
      this.material,
    );
    this.shadow = new ShaderMaterial({
      vertexShader: SHADOW_VERTEX,
      fragmentShader: SHADOW_FRAGMENT,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      uniforms: { uOpacity: { value: 0 }, uSqueeze: { value: 1 } },
    });
    this.shadowMesh = new Mesh(new PlaneGeometry(3, 1.6), this.shadow);
    this.shadowMesh.renderOrder = -1;
    this.scene.add(this.shadowMesh, this.note);
    this.camera.position.z = 4;
  }

  setNote(note: Note) {
    const { fonts } = this.options;
    const { frontPrint, frontInk, backPrint, backInk, glow } = this.sheets;
    const last = this.drawn;
    this.drawn = note;
    const hasChanged = (kind: keyof typeof SHOWN) =>
      !last || SHOWN[kind].some((key) => note[key] !== last[key]);
    if (hasChanged("print")) {
      drawPrint(frontPrint.context, note, "front", fonts);
      drawPrint(backPrint.context, note, "back", fonts);
      frontPrint.texture.needsUpdate = backPrint.texture.needsUpdate = true;
    }
    if (hasChanged("ink")) {
      drawInk(frontInk.context, note, "front", fonts);
      drawInk(backInk.context, note, "back", fonts);
      frontInk.texture.needsUpdate = backInk.texture.needsUpdate = true;
    }
    if (hasChanged("glow")) {
      drawGlow(glow.context, note, fonts);
      glow.texture.needsUpdate = true;
    }

    const { uDark, uShiftA, uShiftB } = this.material.uniforms;
    const { dark, shift } = INKS[note.ink];
    const setColor = (uniform: { value: Vector3 }, color: string) => {
      // The shader works with the same plain values as the drawings.
      const { r, g, b } = new Color().setStyle(color, "srgb-linear");
      uniform.value.set(r, g, b);
    };
    setColor(uDark as { value: Vector3 }, dark);
    setColor(uShiftA as { value: Vector3 }, shift[0]);
    setColor(uShiftB as { value: Vector3 }, shift[1]);
  }

  setFace(map: Uint8Array) {
    (this.face.image.data as Uint8Array).set(map);
    this.face.needsUpdate = true;
  }

  setLamp(isUv: boolean) {
    this.lamp.target = isUv ? 1 : 0;
  }

  resize() {
    const { clientWidth, clientHeight } = this.canvas;
    if (!clientWidth || !clientHeight) return;
    this.renderer.setPixelRatio(
      Math.min(MAX_PIXEL_RATIO, window.devicePixelRatio),
    );
    this.renderer.setSize(clientWidth, clientHeight, false);
    this.camera.aspect = clientWidth / clientHeight;
    const half = Math.tan((FIELD_OF_VIEW * Math.PI) / 360);
    this.camera.position.z = Math.max(
      MARGIN / 2 / half,
      (NOTE_WIDTH * MARGIN) / 2 / half / this.camera.aspect,
    );
  }

  get isFront() {
    return Math.cos(this.turnY.target) > 0;
  }

  get isClose() {
    return this.zoom.target > 1.02;
  }

  /** Scene units for each CSS pixel, before zooming in. */
  private get pixel() {
    const half = Math.tan((FIELD_OF_VIEW * Math.PI) / 360);
    return (half * this.camera.position.z * 2) / this.canvas.clientHeight;
  }

  hold() {
    this.isHeld = true;
  }

  /** Turns the note, or moves it around once it's close. */
  drag(dx: number, dy: number) {
    if (this.isClose) {
      const scale = this.pixel / this.zoom.target;
      this.panTo(this.panX.target + dx * scale, this.panY.target - dy * scale);
      return;
    }
    const { clientWidth } = this.canvas;
    this.turnY.target += (dx / Math.min(900, clientWidth)) * Math.PI * 1.1;
    this.turnX.target = Math.min(
      1,
      Math.max(-1, this.turnX.target + dy * 0.005),
    );
  }

  /** Lets the note settle on whichever side is facing us. */
  release() {
    this.isHeld = false;
    this.turnX.target = 0;
    this.turnY.target = Math.round(this.turnY.target / Math.PI) * Math.PI;
  }

  flip() {
    this.turnY.target = (Math.round(this.turnY.target / Math.PI) + 1) * Math.PI;
  }

  private panTo(x: number, y: number) {
    const clamp = (value: number, limit: number) =>
      Math.min(limit, Math.max(-limit, value));
    const room = 1 - 1 / this.zoom.target;
    this.panX.target = clamp(x, (NOTE_WIDTH / 2) * Math.min(1, room * 1.4));
    this.panY.target = clamp(y, 0.5 * Math.min(1, room * 1.4));
  }

  /** Zooms while whatever is at this point stays put. */
  zoomTo(zoom: number, at?: { x: number; y: number }) {
    const next = Math.min(MAX_ZOOM, Math.max(1, zoom));
    const { left, top, width, height } = this.canvas.getBoundingClientRect();
    const x = at ? (at.x - left - width / 2) * this.pixel : 0;
    const y = at ? (top + height / 2 - at.y) * this.pixel : 0;
    const shift = 1 / next - 1 / this.zoom.target;
    this.zoom.target = next;
    this.panTo(this.panX.target + x * shift, this.panY.target + y * shift);
  }

  zoomBy(factor: number, at?: { x: number; y: number }) {
    this.zoomTo(this.zoom.target * factor, at);
  }

  step(seconds: number) {
    const { isCalm } = this.options;
    this.seconds += seconds;
    const stiffness = this.isHeld ? 260 : 70;
    const damping = this.isHeld ? 26 : 11;
    this.turnX.step(seconds, stiffness, damping);
    this.turnY.step(seconds, stiffness, damping);
    // Air holds the edges back while the note turns.
    this.bend.target = isCalm ? 0.05 : 0.05 - this.turnY.speed * 0.028;
    this.bend.step(seconds, 120, 9);
    for (const spring of [this.zoom, this.panX, this.panY]) {
      spring.step(seconds, 130, 23);
    }
    this.lamp.step(seconds, 60, 16);
  }

  draw() {
    const zoom = this.zoom.value;
    // A hand is never quite still, which is what makes the foil glint.
    const sway = this.options.isCalm ? 0 : 1 / (zoom * zoom);
    const { rotation, position } = this.note;
    rotation.x = this.turnX.value + Math.sin(this.seconds * 0.7) * 0.05 * sway;
    rotation.y = this.turnY.value + Math.sin(this.seconds * 0.9) * 0.1 * sway;
    rotation.z = Math.sin(this.seconds * 0.5) * 0.008 * sway;
    // Backing away keeps the nearest corner in view while the note turns.
    const reach =
      (Math.abs(Math.sin(rotation.y)) * NOTE_WIDTH +
        Math.abs(Math.sin(rotation.x))) /
      2;
    position.set(this.panX.value, this.panY.value, -reach);
    this.camera.zoom = zoom;
    this.camera.updateProjectionMatrix();

    const { uBend, uLamp } = this.material.uniforms;
    uBend.value.set(this.bend.value, this.turnX.speed * 0.02);
    uLamp.value = this.lamp.value;
    this.shadow.uniforms.uSqueeze.value = Math.abs(Math.cos(rotation.y));
    this.shadow.uniforms.uOpacity.value = 0.34 + 0.16 * this.lamp.value;
    this.shadowMesh.position.set(position.x + 0.02, position.y - 0.05, -reach);
    this.renderer.render(this.scene, this.camera);
  }

  /** Both sides, flat and in the light that's on, one above the other. */
  toImage() {
    const gap = 90;
    const width = EXPORT_WIDTH;
    const height = Math.round((width * HEIGHT) / WIDTH);
    const picture = document.createElement("canvas");
    picture.width = width + gap * 2;
    picture.height = height * 2 + gap * 3;
    const context = picture.getContext("2d")!;
    context.fillStyle = "#fff";
    context.fillRect(0, 0, picture.width, picture.height);

    const { rotation, position } = this.note;
    const { uBend } = this.material.uniforms;
    this.shadowMesh.visible = false;
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    const distance = this.camera.position.z;
    this.camera.position.z = 0.5 / Math.tan((FIELD_OF_VIEW * Math.PI) / 360);
    this.camera.zoom = 1;
    this.camera.updateProjectionMatrix();
    uBend.value.set(0, 0);
    position.set(0, 0, 0);
    [0, Math.PI].forEach((side, index) => {
      rotation.set(0, side, 0);
      this.renderer.render(this.scene, this.camera);
      context.drawImage(this.canvas, gap, gap + index * (height + gap));
    });
    this.shadowMesh.visible = true;
    this.camera.position.z = distance;
    this.resize();
    this.draw();
    return picture;
  }

  close() {
    for (const { texture } of Object.values(this.sheets)) texture.dispose();
    this.face.dispose();
    this.note.geometry.dispose();
    this.shadowMesh.geometry.dispose();
    this.material.dispose();
    this.shadow.dispose();
    this.renderer.dispose();
  }
}
