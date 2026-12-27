import * as THREE from "three";

import type { Button, Direction } from "../buttons";
import type { Console } from "../console";
import { GAMES } from "../games";
import { HEIGHT, WIDTH } from "../lcd";
import { SHELLS } from "../pet";
import { drawPet } from "../pet-picture";
import { petStore } from "../pet-store";
import { BODY, createModel, type Model, type Part } from "./model";
import { Spring } from "./spring";

const FIELD_OF_VIEW = 24;
const MAX_PIXEL_RATIO = 2;
const MAX_FRAME_SECONDS = 1 / 4;
const MAX_STEP_SECONDS = 1 / 30;

const TURN_PER_PIXEL = 0.0095;
const MAX_PITCH = 1.35;
/** Close to one of its faces, it turns the rest of the way. */
const SNAP_YAW = 0.7;
const SNAP_PITCH = 0.6;
const GLIDE_SECONDS = 0.22;
const TAP_PIXELS = 8;

const DOOR_ANGLE = 2.1;
const EJECTED = 6.6;
const PIXELS_PER_VOLUME = 18;

type Hit = { part?: Part; point: THREE.Vector3; uv?: THREE.Vector2 };
type Grip = {
  kind: "buttons" | "body" | "wheel";
  /** What was under the finger when it came down. */
  hit: Hit | null;
  button: Button | null;
  x: number;
  y: number;
  time: number;
  hasMoved: boolean;
  /** Pixels per second. */
  speedX: number;
  speedY: number;
};
type LooseBattery = {
  index: number;
  velocity: THREE.Vector3;
  home: THREE.Vector3;
};

type HandheldOptions = {
  canvas: HTMLCanvasElement;
  console: Console;
  isCalm: boolean;
};

/** The console as an object: how it looks, turns, and gets touched. */
export class Handheld {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(FIELD_OF_VIEW, 1, 1, 100);
  private model: Model;
  private raycaster = new THREE.Raycaster();

  private yaw: Spring;
  private pitch = new Spring(0, 60, 14);
  private presses = new Map<Button, Spring>();
  private held = new Map<string, Button>();
  private power = new Spring(1, 300, 30);
  private volume = new Spring(petStore.get().volume, 200, 26);
  private door = new Spring(0, 70, 13);
  private cartridge = new Spring(0, 90, 17);
  private cartridgeStep: "IN" | "RISING" | "SINKING" = "IN";
  private loose: LooseBattery[] = [];
  private isMissing = [false, false];

  private grips = new Map<number, Grip>();
  private wheelLeft = 0;
  private lastSpin = 0;

  private shown = new Uint32Array(WIDTH * HEIGHT);
  private shownShell = "";
  private shownArt = -1;
  private shownFace = "";
  private needsDrawing = true;
  private frame = 0;
  private lastTime = 0;
  private observer = new ResizeObserver(() => this.resize());
  private events = new AbortController();

  constructor(private options: HandheldOptions) {
    const { canvas, isCalm } = options;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
    });
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.autoUpdate = false;

    this.model = createModel(options.console.lcd);
    this.scene.add(this.model.group);
    this.addLights();
    for (const button of [
      ...this.model.buttons.keys(),
      ...(["UP", "DOWN", "LEFT", "RIGHT"] as const),
    ])
      this.presses.set(button, new Spring(0, 900, 42));

    // It comes in with its back to you, which shows that it can turn.
    this.yaw = new Spring(isCalm ? 0 : -Math.PI * 1.25, 34, 9);
    this.yaw.target = 0;

    this.listen(canvas);
    this.observer.observe(canvas);
    this.resize();
    this.frame = requestAnimationFrame(this.tick);
  }

  private addLights() {
    const generator = new THREE.PMREMGenerator(this.renderer);
    const studio = new THREE.Scene();
    studio.background = new THREE.Color("#8b9096");
    const addPanel = (
      [x, y, z]: [number, number, number],
      width: number,
      height: number,
      brightness: number,
    ) => {
      const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
      material.color.setScalar(brightness);
      const panel = new THREE.Mesh(
        new THREE.PlaneGeometry(width, height),
        material,
      );
      panel.position.set(x, y, z);
      panel.lookAt(0, 0, 0);
      studio.add(panel);
    };
    addPanel([-5, 9, 5], 9, 4, 5);
    addPanel([10, 2, 2], 2, 12, 3.5);
    addPanel([-10, 0, -2], 3, 12, 2.5);
    addPanel([4, 9, -6], 10, 3, 3);
    this.scene.environment = generator.fromScene(studio, 0.02).texture;
    this.scene.environmentIntensity = 0.85;
    generator.dispose();
    studio.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      object.geometry.dispose();
      object.material.dispose();
    });

    const sun = new THREE.DirectionalLight("#fffaf2", 2.2);
    sun.position.set(-5, 9, 17);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera = new THREE.OrthographicCamera(-11, 11, 11, -11, 1, 45);
    sun.shadow.normalBias = 0.03;
    sun.shadow.radius = 4;
    this.scene.add(sun);

    const wall = new THREE.Mesh(
      new THREE.PlaneGeometry(90, 90),
      new THREE.ShadowMaterial({ opacity: 0.26 }),
    );
    wall.position.z = -4.3;
    wall.receiveShadow = true;
    this.scene.add(wall);
  }

  private resize() {
    const { clientWidth, clientHeight } = this.options.canvas;
    if (!clientWidth || !clientHeight) return;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, MAX_PIXEL_RATIO));
    this.renderer.setSize(clientWidth, clientHeight, false);
    this.camera.aspect = clientWidth / clientHeight;
    const slope = Math.tan(THREE.MathUtils.degToRad(FIELD_OF_VIEW / 2));
    const height = (BODY.height + 1.3) / 2 / slope;
    const width = (BODY.width + 0.75) / 2 / slope / this.camera.aspect;
    this.camera.position.z = Math.max(height, width) + 1.2;
    this.camera.updateProjectionMatrix();
    this.needsDrawing = true;
  }

  // Touching it.

  private listen(canvas: HTMLCanvasElement) {
    const { signal } = this.events;
    canvas.addEventListener("pointerdown", this.handleDown, { signal });
    canvas.addEventListener("pointermove", this.handleMove, { signal });
    canvas.addEventListener("pointerup", this.handleUp, { signal });
    canvas.addEventListener("pointercancel", this.handleCancel, { signal });
    canvas.addEventListener("wheel", this.handleWheel, {
      signal,
      passive: true,
    });
    canvas.addEventListener("webglcontextrestored", this.redraw, { signal });
  }

  private redraw = () => {
    this.needsDrawing = true;
  };

  private hit({ clientX, clientY }: MouseEvent): Hit | null {
    const box = this.options.canvas.getBoundingClientRect();
    const place = new THREE.Vector2(
      ((clientX - box.left) / box.width) * 2 - 1,
      1 - ((clientY - box.top) / box.height) * 2,
    );
    this.raycaster.setFromCamera(place, this.camera);
    this.model.group.updateMatrixWorld();
    const [first] = this.raycaster.intersectObjects(this.model.targets, false);
    if (!first) return null;
    return {
      part: first.object.userData.part,
      point: this.model.group.worldToLocal(first.point),
      uv: first.uv,
    };
  }

  /** The button at this place, if there is one. */
  private getButton(hit: Hit | null): Button | null {
    if (hit?.part?.kind === "button") return hit.part.button;
    if (hit?.part?.kind !== "pad") return null;
    const x = hit.point.x - this.model.pad.position.x;
    const y = hit.point.y - this.model.pad.position.y;
    if (Math.abs(x) > Math.abs(y)) return x > 0 ? "RIGHT" : "LEFT";
    return y > 0 ? "UP" : "DOWN";
  }

  private handleDown = (event: PointerEvent) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const hit = this.hit(event);
    const button = this.getButton(hit);
    const isWheel = hit?.part?.kind === "wheel";
    const grip: Grip = {
      kind: button ? "buttons" : isWheel ? "wheel" : "body",
      hit,
      button,
      x: event.clientX,
      y: event.clientY,
      time: event.timeStamp,
      hasMoved: false,
      speedX: 0,
      speedY: 0,
    };
    this.options.canvas.setPointerCapture(event.pointerId);
    this.grips.set(event.pointerId, grip);
    if (button) this.press(button, `pointer-${event.pointerId}`);
    this.options.canvas.style.cursor = button ? "pointer" : "grabbing";
  };

  private handleMove = (event: PointerEvent) => {
    const grip = this.grips.get(event.pointerId);
    if (!grip) {
      if (event.pointerType === "mouse") {
        const isPart = Boolean(this.hit(event)?.part);
        this.options.canvas.style.cursor = isPart ? "pointer" : "grab";
      }
      return;
    }
    if (grip.kind === "buttons") {
      // A thumb slides from one direction to the next.
      const button = this.getButton(this.hit(event));
      if (!button || button === grip.button) return;
      const name = `pointer-${event.pointerId}`;
      this.release(name);
      grip.button = button;
      this.press(button, name);
      return;
    }

    const dx = event.clientX - grip.x;
    const dy = event.clientY - grip.y;
    if (!grip.hasMoved && Math.hypot(dx, dy) < TAP_PIXELS) return;
    const seconds = Math.max(0.004, (event.timeStamp - grip.time) / 1000);
    grip.time = event.timeStamp;
    grip.x = event.clientX;
    grip.y = event.clientY;
    // The first bit only shows that this is a drag.
    if (!grip.hasMoved) {
      grip.hasMoved = true;
      return;
    }

    if (grip.kind === "wheel") {
      this.wheelLeft -= dy / PIXELS_PER_VOLUME;
      const step = Math.trunc(this.wheelLeft);
      this.wheelLeft -= step;
      if (step) this.options.console.changeVolume(step);
      return;
    }
    // Two fingers would pull it in two directions.
    const isFirst = [...this.grips.values()].find(
      ({ kind }) => kind === "body",
    );
    if (isFirst !== grip) return;
    grip.speedX += (dx / seconds - grip.speedX) * 0.4;
    grip.speedY += (dy / seconds - grip.speedY) * 0.4;
    this.yaw.value += dx * TURN_PER_PIXEL;
    this.pitch.value = THREE.MathUtils.clamp(
      this.pitch.value + dy * TURN_PER_PIXEL,
      -MAX_PITCH,
      MAX_PITCH,
    );
    for (const spring of [this.yaw, this.pitch]) {
      spring.target = spring.value;
      spring.speed = 0;
    }
    this.needsDrawing = true;
  };

  private handleUp = (event: PointerEvent) => {
    const grip = this.grips.get(event.pointerId);
    if (!grip) return;
    this.grips.delete(event.pointerId);
    this.options.canvas.style.cursor = "";
    if (grip.kind === "buttons") this.release(`pointer-${event.pointerId}`);
    else if (!grip.hasMoved) this.use(grip.hit);
    else if (grip.kind === "body") {
      const isStill = event.timeStamp - grip.time > 80;
      this.letGo(isStill ? 0 : grip.speedX, isStill ? 0 : grip.speedY);
    }
  };

  private handleCancel = (event: PointerEvent) => {
    const grip = this.grips.get(event.pointerId);
    this.grips.delete(event.pointerId);
    if (grip?.kind === "buttons") this.release(`pointer-${event.pointerId}`);
    if (grip?.kind === "body") this.letGo(0, 0);
  };

  private handleWheel = (event: WheelEvent) => {
    if (this.hit(event)?.part?.kind !== "wheel" || !event.deltaY) return;
    this.wheelLeft -= event.deltaY / 100;
    const step = Math.trunc(this.wheelLeft);
    this.wheelLeft -= step;
    if (step) this.options.console.changeVolume(Math.sign(step));
  };

  /** Turns on for a bit, and then to the closest face if one is close. */
  private letGo(speedX: number, speedY: number) {
    const { yaw, pitch } = this;
    yaw.speed = THREE.MathUtils.clamp(speedX * TURN_PER_PIXEL, -16, 16);
    pitch.speed = THREE.MathUtils.clamp(speedY * TURN_PER_PIXEL, -8, 8);
    yaw.target = yaw.value + yaw.speed * GLIDE_SECONDS;
    pitch.target = THREE.MathUtils.clamp(
      pitch.value + pitch.speed * GLIDE_SECONDS,
      -MAX_PITCH,
      MAX_PITCH,
    );
    const face = Math.round(yaw.target / Math.PI) * Math.PI;
    const isClose =
      Math.abs(yaw.target - face) < SNAP_YAW &&
      Math.abs(pitch.target) < SNAP_PITCH;
    if (isClose) {
      yaw.target = face;
      pitch.target = 0;
    }
  }

  /** A click on something that isn't a button. */
  private use(hit: Hit | null) {
    const { console } = this.options;
    const { part } = hit ?? {};
    if (!part) return;
    if (part.kind === "screen" && hit?.uv) {
      const x = Math.floor(hit.uv.x * WIDTH);
      console.tap(x, Math.floor((1 - hit.uv.y) * HEIGHT));
    } else if (part.kind === "switch") this.togglePower();
    else if (part.kind === "wheel") {
      const { volume } = petStore.get();
      // Goes around, for those who only click.
      console.changeVolume(volume === 5 ? -5 : 1);
    } else if (part.kind === "door") this.toggleDoor();
    else if (part.kind === "battery") this.toggleBattery(part.index);
    else if (part.kind === "bay") {
      const index = this.isMissing.indexOf(true);
      if (index >= 0) this.toggleBattery(index);
    } else if (part.kind === "cartridge") this.swapCartridge();
  }

  togglePower() {
    this.options.console.toggle();
    this.options.console.play("clunk", 1.6);
  }

  swapCartridge() {
    if (this.cartridgeStep !== "IN") return;
    this.cartridgeStep = "RISING";
    this.cartridge.target = EJECTED;
    this.options.console.eject();
    this.options.console.play("clunk");
  }

  private toggleDoor() {
    this.door.target = this.door.target ? 0 : DOOR_ANGLE;
    this.options.console.play("clunk", 1.2);
  }

  private toggleBattery(index: number) {
    const { console } = this.options;
    const battery = this.model.batteries[index];
    console.play("clunk", 0.8);
    if (!this.isMissing[index]) {
      this.isMissing[index] = true;
      console.cutPower();
      this.loose.push({
        index,
        home: battery.position.clone(),
        velocity: new THREE.Vector3((Math.random() - 0.5) * 5, 7, -9),
      });
      return;
    }
    const falling = this.loose.find((battery) => battery.index === index);
    if (!falling) return;
    this.loose = this.loose.filter((other) => other !== falling);
    battery.position.copy(falling.home);
    battery.rotation.set(0, 0, index ? Math.PI : 0);
    battery.visible = true;
    this.isMissing[index] = false;
    this.needsDrawing = true;
    if (this.isMissing.includes(true)) return;
    console.hasPower = true;
    console.toggle();
  }

  /** Turns to the other side, or straight if it's in between. */
  flip() {
    const side = Math.round(this.yaw.target / Math.PI);
    this.yaw.target = (side + 1) * Math.PI;
    this.pitch.target = 0;
  }

  /** Several things can hold the same button, like a key and a finger. */
  press(button: Button, by: string) {
    const isHeld = [...this.held.values()].includes(button);
    this.held.set(by, button);
    this.presses.get(button)!.target = 1;
    // The front comes back when somebody plays on.
    const turns = Math.PI * 2;
    this.yaw.target = Math.round(this.yaw.target / turns) * turns;
    this.pitch.target = 0;
    if (!isHeld) this.options.console.press(button);
  }

  release(by: string) {
    const button = this.held.get(by);
    if (!button) return;
    this.held.delete(by);
    if ([...this.held.values()].includes(button)) return;
    this.presses.get(button)!.target = 0;
    this.options.console.release(button);
  }

  releaseAll() {
    for (const by of this.held.keys()) this.release(by);
  }

  // Showing it.

  private tick = (time: number) => {
    this.frame = requestAnimationFrame(this.tick);
    const seconds = Math.min(
      MAX_FRAME_SECONDS,
      Math.max(0, time - this.lastTime) / 1000,
    );
    this.lastTime = time;
    this.options.console.repeat(seconds);
    // Slow computers see fewer pictures, but the games keep their speed.
    for (let left = seconds; left > 0; left -= MAX_STEP_SECONDS)
      this.options.console.update(Math.min(left, MAX_STEP_SECONDS));
    const hasMoved = this.move(seconds);
    const hasChanged = this.updatePictures();
    if (!hasMoved && !hasChanged && !this.needsDrawing) return;
    // Most of the time only the screen changes, which throws no shadow.
    if (hasMoved || this.needsDrawing)
      this.renderer.shadowMap.needsUpdate = true;
    this.needsDrawing = false;
    this.renderer.render(this.scene, this.camera);
  };

  private move(seconds: number) {
    const { model } = this;
    const { console } = this.options;
    this.power.target = console.isOn ? 1 : 0;
    this.volume.target = petStore.get().volume;

    const springs = [
      this.yaw,
      this.pitch,
      this.power,
      this.volume,
      this.door,
      this.cartridge,
      ...this.presses.values(),
    ];
    let isMoving = false;
    for (const spring of springs) isMoving = spring.update(seconds) || isMoving;
    isMoving = this.moveBatteries(seconds) || isMoving;
    this.moveCartridge();
    this.feelSpin(seconds);

    model.group.rotation.set(this.pitch.value, this.yaw.value, 0);
    model.power.position.x = -2.8 + this.power.value * 0.5;
    model.lcdMaterial.uniforms.power.value = this.power.value;
    model.materials.light.emissiveIntensity = this.power.value * 1.1;
    model.wheel.rotation.z = -this.volume.value * 0.5;
    model.door.rotation.x = -this.door.value;
    model.cartridge.position.y = model.cartridgeY + this.cartridge.value;

    const getPress = (button: Button) => this.presses.get(button)!.value;
    for (const [button, object] of model.buttons) {
      const isRound = button === "A" || button === "B";
      const rest = isRound ? 0.45 : 0.02;
      object.position.z = rest - getPress(button) * (isRound ? 0.2 : 0.09);
    }
    const lean = (from: Direction, to: Direction) =>
      (getPress(to) - getPress(from)) * 0.13;
    model.pad.rotation.set(lean("UP", "DOWN"), lean("LEFT", "RIGHT"), 0);
    return isMoving;
  }

  private moveCartridge() {
    const { console } = this.options;
    if (this.cartridgeStep === "RISING" && this.cartridge.value > 6.2) {
      this.cartridgeStep = "SINKING";
      this.cartridge.target = 0;
      console.swap();
    }
    if (this.cartridgeStep === "SINKING" && this.cartridge.value < 0.04) {
      this.cartridgeStep = "IN";
      console.insert();
      console.play("clunk", 0.9);
    }
  }

  private moveBatteries(seconds: number) {
    let isMoving = false;
    for (const { index, velocity } of this.loose) {
      const battery = this.model.batteries[index];
      if (!battery.visible) continue;
      isMoving = true;
      velocity.y -= 34 * seconds;
      battery.position.addScaledVector(velocity, seconds);
      battery.rotation.x += 5 * seconds;
      battery.rotation.z += 3 * seconds;
      battery.visible = battery.position.y > -30;
    }
    return isMoving;
  }

  /** Whoever is inside notices when it gets spun around. */
  private feelSpin(seconds: number) {
    if (seconds === 0) return;
    const spin = this.yaw.value - this.lastSpin;
    this.lastSpin = this.yaw.value;
    const isHeld = [...this.grips.values()].some(
      ({ kind, hasMoved }) => kind === "body" && hasMoved,
    );
    if (isHeld && spin) this.options.console.shake((spin / seconds) * 0.05);
  }

  private updatePictures() {
    const { model, shown } = this;
    const { console } = this.options;
    const { pixels } = console.lcd;
    const pet = petStore.get();
    let hasChanged = false;

    if (pixels.some((pixel, index) => pixel !== shown[index])) {
      shown.set(pixels);
      model.lcdMaterial.uniforms.map.value.needsUpdate = true;
      hasChanged = true;
    }
    if (this.shownShell !== pet.shell) {
      this.shownShell = pet.shell;
      model.materials.shell.color.set(SHELLS[pet.shell]);
      hasChanged = true;
    }
    const look = `${pet.skin} ${pet.hat} ${pet.accessory}`;
    if (this.shownFace !== look) {
      this.shownFace = look;
      this.shownArt = -1;
      model.face.lcd.clear("#e8b4c0");
      drawPet(
        model.face.lcd,
        { ...pet, cleanliness: 100, status: "IDLE" },
        18,
        32,
      );
      model.face.texture.needsUpdate = true;
    }
    if (this.shownArt !== console.slot) {
      this.shownArt = console.slot;
      GAMES[console.slot].drawArt(model.art.lcd, pet, 0.4);
      model.art.texture.needsUpdate = true;
      hasChanged = true;
    }
    return hasChanged;
  }

  close() {
    cancelAnimationFrame(this.frame);
    this.events.abort();
    this.observer.disconnect();
    this.model.dispose();
    this.scene.environment?.dispose();
    this.renderer.dispose();
  }
}
