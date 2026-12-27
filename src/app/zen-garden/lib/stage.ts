import {
  ACESFilmicToneMapping,
  Color,
  DirectionalLight,
  Fog,
  HemisphereLight,
  MathUtils,
  Plane,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";

import { isTouchDevice } from "@/lib/touch";

import { createAir } from "./air";
import { CameraRig } from "./camera-rig";
import { Cursor } from "./cursor";
import { clampToGarden, type Garden, type Item, type Point } from "./garden";
import { Ground } from "./ground";
import { Halo } from "./halo";
import type { ItemKind } from "./items";
import { DEFAULT_LOOK, getLight, SANDS, type Look } from "./look";
import { disposeMarkMaterials } from "./marks";
import { createItemMaterial } from "./material";
import { Mirror } from "./mirror";
import { Portraits } from "./portraits";
import { Sand } from "./sand";
import { createNoise, createShade } from "./textures";
import { Things } from "./things";
import { WeatherField } from "./weather";

const MAX_STEP = 1 / 15;
const MAX_PIXEL_RATIO = 2;
const MIN_SHARPNESS = 0.5;
/** Slower than this, and it draws fewer pixels. Phones that save power draw 30. */
const SLOW_FRAME = 1 / 27;
const PICTURE_SIZE = 2400;
const SUN_DISTANCE = 40;
const SHADOW_REACH = 21;
const REST_DAY_SECONDS = 150;
const GROUND = new Plane(new Vector3(0, 1, 0), 0);

function createSun(isPhone: boolean) {
  const sun = new DirectionalLight();
  const { shadow } = sun;
  sun.castShadow = true;
  shadow.mapSize.setScalar(isPhone ? 2048 : 4096);
  shadow.radius = isPhone ? 2 : 3.5;
  shadow.normalBias = 0.03;
  shadow.bias = -0.0006;
  shadow.camera.left = shadow.camera.bottom = -SHADOW_REACH;
  shadow.camera.right = shadow.camera.top = SHADOW_REACH;
  shadow.camera.near = 1;
  shadow.camera.far = SUN_DISTANCE * 2;
  return sun;
}

/** Draws the garden, and finds out what is under the pointer. */
export class Stage {
  readonly rig = new CameraRig();
  readonly cursor: Cursor;

  private renderer: WebGLRenderer;
  private scene = new Scene();
  private sun: DirectionalLight;
  private fog = new Fog("#ffffff", 40, 120);
  private sky = new HemisphereLight();
  private raycaster = new Raycaster();
  private air;
  private halo: Halo;
  private sand: Sand;
  private ground: Ground;
  private mirror: Mirror;
  private things: Things;
  private weather: WeatherField;
  private portraits: Portraits;

  private look: Look = DEFAULT_LOOK;
  /** Follows the hour that was asked for. */
  private hour = DEFAULT_LOOK.hour;
  private isResting = false;
  private restSeconds = 0;
  private hasWater = false;
  private screen = { width: 1, height: 1 };
  private sharpness = 1;
  private slowSeconds = 0;
  private lastFrame = 0;

  constructor(canvas: HTMLCanvasElement, onKnock: () => void) {
    const isPhone = isTouchDevice();
    this.renderer = new WebGLRenderer({
      canvas,
      antialias: true,
      // Portraits need a clear background.
      alpha: true,
      powerPreference: "high-performance",
    });
    this.renderer.autoClear = false;
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.14;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.autoUpdate = false;

    this.halo = new Halo(this.renderer);
    this.air = createAir({
      noise: createNoise(),
      shade: createShade(),
      halo: this.halo.texture,
    });
    this.sand = new Sand(this.renderer, isPhone ? 2048 : 3072);
    this.mirror = new Mirror(this.renderer);
    this.ground = new Ground(this.air, {
      ...this.sand.textures,
      mirror: this.mirror.texture,
    });
    const still = createItemMaterial(this.air);
    const animal = createItemMaterial(this.air, { isAnimal: true });
    this.things = new Things({ still, animal }, this.halo, onKnock);
    this.cursor = new Cursor(still);
    this.weather = new WeatherField(this.air);
    this.portraits = new Portraits(this.renderer);

    this.sun = createSun(isPhone);
    this.scene.fog = this.fog;
    this.scene.add(
      this.sun,
      this.sun.target,
      this.sky,
      this.ground,
      this.things.group,
      this.cursor.group,
      this.weather,
    );

    canvas.addEventListener("webglcontextrestored", this.redraw);
    this.resume();
  }

  show(garden: Garden) {
    this.sand.show(garden.marks);
    this.things.show(garden);
    this.hasWater = garden.marks.some(({ kind }) => kind === "water");
  }

  setLook(look: Look) {
    this.look = look;
  }

  /** While someone rests, the camera wanders and the day goes by. */
  setResting(isResting: boolean) {
    const isCalm = window.matchMedia("(prefers-reduced-motion: reduce)");
    this.rig.isDrifting = isResting && !isCalm.matches;
    this.isResting = isResting;
    this.restSeconds = 0;
  }

  touch(item: Item) {
    this.things.touch(item.id);
  }

  getPortrait(kind: ItemKind) {
    return this.portraits.get(kind);
  }

  resize(width: number, height: number) {
    this.screen = { width, height };
    this.rig.resize(width, height);
    this.fitCanvas();
    // A new size empties the canvas, which would flash.
    this.draw();
  }

  /** The item and the place on the ground under a spot on the screen. */
  find(x: number, y: number): { item: Item | null; point: Point } {
    const { width, height } = this.screen;
    const spot = new Vector2((x / width) * 2 - 1, 1 - (y / height) * 2);
    this.raycaster.setFromCamera(spot, this.rig.camera);
    const place = new Vector3();
    this.raycaster.ray.intersectPlane(GROUND, place);
    return {
      item: this.things.find(this.raycaster),
      point: clampToGarden([place.x, place.z]),
    };
  }

  /** The garden by itself, in more detail than the screen shows. */
  takePicture() {
    const { width, height } = this.screen;
    const isCursorVisible = this.cursor.group.visible;
    this.cursor.group.visible = false;
    this.renderer.setPixelRatio(PICTURE_SIZE / Math.max(width, height));
    this.renderer.setSize(width, height, false);
    this.draw();

    const picture = document.createElement("canvas");
    picture.width = this.renderer.domElement.width;
    picture.height = this.renderer.domElement.height;
    picture.getContext("2d")!.drawImage(this.renderer.domElement, 0, 0);

    this.cursor.group.visible = isCursorVisible;
    this.fitCanvas();
    this.draw();
    return picture;
  }

  /** Nothing moves behind the picture dialog, which saves battery. */
  pause() {
    this.renderer.setAnimationLoop(null);
  }

  resume() {
    this.renderer.setAnimationLoop((time) => this.drawFrame(time / 1000));
  }

  dispose() {
    const { domElement: canvas } = this.renderer;
    canvas.removeEventListener("webglcontextrestored", this.redraw);
    this.pause();
    disposeMarkMaterials();
    this.renderer.dispose();
    // Leaving the page doesn't free the graphics memory soon enough by itself.
    // React's development mode mounts twice, and needs the same canvas again.
    window.setTimeout(() => {
      if (!canvas.isConnected) this.renderer.forceContextLoss();
    });
  }

  /** Browsers can throw textures away while the page is in the background. */
  private redraw = () => {
    this.sand.redraw();
    this.things.redraw();
  };

  private fitCanvas() {
    const { width, height } = this.screen;
    const ratio =
      Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO) * this.sharpness;
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(width, height, false);
    this.mirror.resize(width * ratio, height * ratio);
  }

  private drawFrame(time: number) {
    const passed = time - this.lastFrame;
    this.lastFrame = time;
    const seconds = Math.min(passed, MAX_STEP);
    this.keepSmooth(passed);

    this.air.uTime.value += seconds;
    this.rig.update(seconds);
    this.sand.update(seconds);
    const isMoving = this.things.update(seconds);
    const isTurning = this.updateLight(seconds);
    this.weather.update(
      seconds,
      this.look.weather,
      this.rig.target,
      this.sun.color,
    );
    this.renderer.shadowMap.needsUpdate = isMoving || isTurning;
    this.draw();
  }

  private draw() {
    if (this.hasWater) {
      this.ground.visible = this.weather.visible = false;
      this.mirror.draw(
        this.scene,
        this.rig.camera,
        this.rig.target,
        this.ground.mirrorMatrix,
      );
      this.ground.visible = this.weather.visible = true;
    }
    this.renderer.setClearColor(this.fog.color, 1);
    this.renderer.clear();
    this.renderer.render(this.scene, this.rig.camera);
  }

  private getHour(seconds: number) {
    if (!this.isResting) return this.look.hour;
    this.restSeconds += seconds;
    // Goes on to the night, and then back again.
    const hour = (this.look.hour + this.restSeconds / REST_DAY_SECONDS) % 2;
    return hour > 1 ? 2 - hour : hour;
  }

  /** Returns whether shadows have to follow. */
  private updateLight(seconds: number) {
    const before = this.hour;
    const wanted = this.getHour(seconds);
    this.hour = MathUtils.damp(this.hour, wanted, 6, seconds);
    if (Math.abs(wanted - this.hour) < 0.0005) this.hour = wanted;

    const light = getLight(this.hour);
    const cloudy = Math.max(
      this.air.uRain.value * 0.75,
      this.air.uSnow.value * 0.5,
    );
    this.sun.position.copy(light.direction).multiplyScalar(SUN_DISTANCE);
    this.sun.color.copy(light.sun);
    this.sun.intensity = light.strength * (1 - cloudy);
    this.sky.color.copy(light.sky);
    this.sky.intensity = light.fill * (1 + cloudy * 0.35);

    const sand = new Color(SANDS[this.look.sand].color);
    this.ground.color.lerp(sand, 1 - Math.exp(-5 * seconds));
    this.sky.groundColor
      .copy(this.ground.color)
      .multiply(light.sun)
      .multiplyScalar(0.6);
    this.air.uSun.value.copy(light.direction);
    this.air.uSky.value.copy(light.sky).multiplyScalar(light.fill * 0.6);
    this.air.uLamps.value = light.lamps;
    this.fog.color
      .copy(this.ground.color)
      .multiply(light.sky)
      .multiplyScalar(light.fill * 0.4);
    return this.hour !== before;
  }

  /** Draws fewer pixels on devices that can't keep up. */
  private keepSmooth(seconds: number) {
    // One long gap can also come from switching tabs.
    const passed = Math.min(seconds, 0.5);
    this.slowSeconds += passed > SLOW_FRAME ? passed : -passed;
    this.slowSeconds = Math.max(this.slowSeconds, 0);
    if (this.slowSeconds < 1.5 || this.sharpness <= MIN_SHARPNESS) return;
    this.slowSeconds = 0;
    this.sharpness = Math.max(MIN_SHARPNESS, this.sharpness * 0.8);
    this.fitCanvas();
  }
}
