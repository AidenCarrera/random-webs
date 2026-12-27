import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import { createBuildings } from "./buildings";
import { Car, type CarStyle } from "./car";
import { createRoad, createRoadside } from "./road";
import { LAMP_GAP, uniforms } from "./shared";
import { createFinish, createSigns } from "./signs";
import { createSky } from "./sky";
import { createFlyers, createRain } from "./weather";

const SIGNS_URL = "/typing-racer/signs.webp";

/** You, and then both rivals. */
const CARS: CarStyle[] = [
  {
    paint: "#c41603",
    hasWing: true,
    tailLights: [
      [0.86, 0.05, 0.43, 0.76],
      [0.1, 0.2, 0.83, 0.68],
    ],
  },
  {
    paint: "#cfd2cf",
    tailLights: [
      [0.2, 0.2, 0.72, 0.69],
      [0.2, 0.2, 0.44, 0.69],
    ],
  },
  {
    paint: "#4fae08",
    hasWing: true,
    tailLights: [
      [0.52, 0.06, 0.6, 0.79],
      [0.38, 0.06, 0.67, 0.7],
      [0.24, 0.06, 0.74, 0.61],
    ],
  },
];
const LANES = [0, -4.2, 4.2];

/** Every character typed is worth this many meters. */
const METERS = 9;
const CRUISING_SPEED = 15;
const VICTORY_SPEED = 46;
/** A rival is never drawn further ahead than this, in meters. */
const SIGHT = 62;
/** How far behind the car the camera is after the finish. */
const FINISHED_CHASE = 0.6;
/** In seconds. */
const SLOW_FRAME = 1 / 27;

const { damp, lerp } = THREE.MathUtils;

export type CityRace = {
  length: number;
  /** Characters that you and both rivals have behind you. */
  progress: number[];
  isWaiting: boolean;
  mistakes: number;
  /** From 0 to 1, for typing without a mistake. */
  boost: number;
};

/** The city at night, and the race through it. */
export class Stage {
  readonly canvas: HTMLCanvasElement;
  race: CityRace | null = null;
  /**
   * Where the car should be, from the top of the screen (0) to the bottom.
   * That's its middle on the menu, and its back wheels in a race.
   */
  focus = 0.5;

  private renderer = new THREE.WebGLRenderer({ antialias: true });
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(50, 1, 0.3, 1200);
  private cars = CARS.map((style) => new Car(style));
  private carLights = CARS.map(() => new THREE.Vector4());
  private road = createRoad(this.carLights);
  private streetLight = new THREE.PointLight("#ffe4c8", 130, 34);
  private rainSpeed = { value: 0 };
  private finish: ReturnType<typeof createFinish>;

  /** Smooth versions of what the race says. The first two chase each other. */
  private chased = [0, 0, 0];
  private driven = [0, 0, 0];
  private cruise = CRUISING_SPEED;
  private speed = 0;
  private heat = 0;
  private slide = 0;
  /** 0 beside the car, and 1 behind it. */
  private chase = 0;
  private mistakes = 0;
  /** Follows `focus`. */
  private height = 0.5;
  private quality = 1;
  private frameTime = 0;

  constructor(private isCalm: boolean) {
    const { renderer, scene } = this;
    this.canvas = renderer.domElement;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;

    const signs = new THREE.TextureLoader().load(SIGNS_URL);
    signs.colorSpace = THREE.SRGBColorSpace;
    signs.anisotropy = 8;
    this.finish = createFinish(signs);
    scene.add(
      createSky(),
      createBuildings(),
      createSigns(signs),
      createRoadside(),
      createFlyers(),
    );
    this.reflectCity();

    scene.add(
      this.road,
      this.finish.group,
      this.streetLight,
      ...this.cars.map(({ group }) => group),
    );
    if (!isCalm) scene.add(createRain(this.rainSpeed));
  }

  /** The cars mirror the city as it looks from the start. */
  private reflectCity() {
    // Two long lamps that aren't really there draw the lines of the bodywork.
    const lamps = new THREE.Mesh(
      mergeGeometries(
        [-5, 5].map((x) =>
          new THREE.BoxGeometry(1, 0.1, 70).translate(x, 9, 0),
        ),
      ),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 6, 5) }),
    );
    this.scene.add(lamps);
    const generator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = generator.fromScene(this.scene, 0.01, 0.5, 1000, {
      position: new THREE.Vector3(0, 2, 0),
    }).texture;
    this.scene.environmentIntensity = 2.2;
    generator.dispose();
    this.scene.remove(lamps);
  }

  resize(width: number, height: number) {
    const ratio = Math.min(window.devicePixelRatio, 1.75) * this.quality;
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(width, height);
    this.road
      .getRenderTarget()
      .setSize((width * ratio) / 2, (height * ratio) / 2);
    this.camera.aspect = width / height;
  }

  /** Draws fewer pixels on a slow device, because typing has to stay smooth. */
  private keepUp(seconds: number) {
    this.frameTime = damp(this.frameTime, seconds, 0.7, seconds);
    if (this.frameTime < SLOW_FRAME || this.quality < 0.5) return;
    this.quality *= 0.75;
    this.frameTime = 0;
    this.resize(this.canvas.clientWidth, this.canvas.clientHeight);
  }

  update(seconds: number) {
    this.keepUp(seconds);
    this.drive(seconds);
    this.placeCars(seconds);
    this.aimCamera(seconds);
    this.renderer.render(this.scene, this.camera);
  }

  private drive(seconds: number) {
    const { race } = this;
    const isDone = race !== null && race.progress[0] === race.length;
    const cruise = !race ? CRUISING_SPEED : isDone ? VICTORY_SPEED : 0;
    this.cruise = damp(this.cruise, cruise, race ? 2.5 : 1, seconds);

    // A new race starts over at zero, which isn't driving backwards.
    const progress = race?.progress ?? [0, 0, 0];
    if (race?.isWaiting || !race) {
      this.chased.fill(0);
      this.driven.fill(0);
    }
    const before = this.driven[0];
    progress.forEach((characters, index) => {
      this.chased[index] = damp(this.chased[index], characters, 4, seconds);
      this.driven[index] = damp(
        this.driven[index],
        this.chased[index],
        4,
        seconds,
      );
    });

    const metersDriven = (this.driven[0] - before) * METERS;
    const meters = metersDriven + this.cruise * seconds;
    this.speed =
      seconds > 0 ? damp(this.speed, meters / seconds, 6, seconds) : 0;
    this.heat = damp(this.heat, isDone ? 1 : (race?.boost ?? 0), 3, seconds);

    const mistakes = race?.mistakes ?? 0;
    if (mistakes > this.mistakes) this.slide = mistakes % 2 ? 1 : -1;
    this.mistakes = mistakes;
    this.slide = damp(this.slide, 0, 5, seconds);

    uniforms.uTime.value += seconds;
    if (this.isCalm) return;
    uniforms.uDistance.value += meters;
    uniforms.uCurve.value = Math.sin(uniforms.uDistance.value / 330) * 0.00042;
    this.rainSpeed.value = this.speed;
  }

  private placeCars(seconds: number) {
    const isRacing = this.race !== null;
    this.cars.forEach(({ group }, index) => {
      const lead = (this.driven[index] - this.driven[0]) * METERS;
      // Ahead, distance shrinks so that both rivals stay in sight.
      const z = lead > 0 ? SIGHT * (Math.exp(-lead / 110) - 1) : -lead;
      const sway = Math.sin(uniforms.uTime.value * 0.7 + index * 2) * 0.12;
      const x = LANES[index] + sway * Math.min(this.speed / 30, 1);
      group.position.set(x + uniforms.uCurve.value * z * z, 0, z);
      group.rotation.y = 2 * uniforms.uCurve.value * z;
      group.visible = index === 0 || (isRacing && z < 14);

      const heat = index === 0 ? this.heat : 0;
      this.cars[index].update(
        seconds,
        this.speed,
        heat,
        index === 0 ? this.slide : 0,
      );
      this.carLights[index].set(x, group.visible ? z : 1000, heat, 0);
    });
    this.cars[0].group.position.x += this.slide * 0.45;

    const lampZ = ((uniforms.uDistance.value + 24) % LAMP_GAP) - 24;
    this.streetLight.position.set(5.5, 8, lampZ);

    const { race } = this;
    const left = race ? (race.length - this.driven[0]) * METERS : 0;
    this.finish.group.visible = race !== null && left > 1;
    this.finish.place.value = Math.min(-0.01, -left);
  }

  private aimCamera(seconds: number) {
    const { camera } = this;
    const { race } = this;
    const isDone = race?.progress[0] === race?.length;
    const goal = !race ? 0 : isDone ? FINISHED_CHASE : 1;
    this.chase = this.isCalm ? goal : damp(this.chase, goal, 1.7, seconds);
    const { chase } = this;
    const rush = Math.min(this.speed / 90, 1);
    const isPortrait = camera.aspect < 0.8;

    const time = uniforms.uTime.value;
    const orbit = this.isCalm ? 0 : Math.sin(time * 0.13) * 0.22;
    const angle = lerp(0.62 + orbit, 0, chase);
    const distance =
      lerp(7.4, 7.8 + rush * 0.6, chase) *
      (isPortrait ? lerp(1.7, 1.25, chase) : 1);
    const shake = this.isCalm ? 0 : rush * 0.02 + Math.abs(this.slide) * 0.05;
    camera.position.set(
      Math.sin(angle) * distance + Math.sin(time * 37) * shake,
      lerp(1.15, 2.5, chase) + Math.sin(time * 43) * shake,
      Math.cos(angle) * distance,
    );
    camera.lookAt(0, lerp(1.0, 1.25, chase), lerp(0, -8, chase));

    camera.fov = lerp(46, 60 + rush * 10, chase) * (isPortrait ? 1.15 : 1);
    const { width, height } = this.canvas;
    // Moves the picture until the car is where the page has room for it.
    camera.clearViewOffset();
    camera.updateMatrixWorld();
    const behind = Math.min(chase / FINISHED_CHASE, 1);
    const car = new THREE.Vector3(
      0,
      lerp(0.6, 0, behind),
      lerp(0, 2.3, behind),
    ).project(camera);
    this.height = this.isCalm
      ? this.focus
      : damp(this.height, this.focus, 4, seconds);
    const offset = (0.5 - car.y / 2 - this.height) * height;
    camera.setViewOffset(width, height, 0, offset, width, height);
  }

  dispose() {
    this.scene.traverse((item) => {
      if (!(item instanceof THREE.Mesh)) return;
      item.geometry.dispose();
      item.material.dispose();
    });
    this.scene.environment?.dispose();
    this.road.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
