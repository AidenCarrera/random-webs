import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

import { Cubes, FLOOR, getCubeSpec, type Arrangement } from "./cubes";

const BACKGROUND = "#06070b";
/** How high the camera looks, which is lower for a pile on the floor. */
const SHAPE_TARGET = -1.2;
const PILE_TARGET = -2;
const CAMERA_HEIGHT = 6.8;
const MIN_TILT = 0.1;
const MAX_TILT = 1.4;
const FOG_START = 11;
const FOG_END = 25;

const SLOW_PACE = 0.12;
const CHARGE_SECONDS = 1.3;
/** Presses shorter than this are taps, which don't gather any cubes. */
const TAP_SECONDS = 0.16;

const { clamp, damp } = THREE.MathUtils;

export type StageState = Arrangement & {
  isSlow: boolean;
  /** Which way the keyboard turns the camera, from -1 to 1 on each axis. */
  steering: { turn: number; tilt: number };
};

/** The dark room around the cubes, seen through a camera that can circle it. */
export class Stage {
  readonly canvas: HTMLCanvasElement;
  readonly cubes: Cubes;

  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private fog = new THREE.Fog(BACKGROUND);
  private camera = new THREE.PerspectiveCamera();
  private mesh: THREE.InstancedMesh;
  /** Lights the floor in the color of the cubes. */
  private tint = new THREE.PointLight("#fff", 9, 9);
  /** Lights up the cubes around a charge. */
  private spark = new THREE.PointLight("#ffe3f0", 0, 7);

  private raycaster = new THREE.Raycaster();
  private view = { turn: 0, tilt: 0, zoom: 1 };
  private wantedView = { ...this.view };
  /** What the camera circles around. */
  private target = new THREE.Vector3(0, SHAPE_TARGET, 0);
  private restTilt = 0;
  private distance = 1;

  private pace = 1;
  private sweepStrength = 0;
  /** Seconds the pointer has been held, or null when it's not. */
  private heldFor: number | null = null;
  private chargePoint = new THREE.Vector3();

  constructor() {
    const { count, size } = getCubeSpec();
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.canvas = this.renderer.domElement;
    this.cubes = new Cubes(count, size * 0.6, calm.matches);

    const material = new THREE.MeshStandardMaterial({
      roughness: 0.3,
      metalness: 0.15,
      envMap: this.createReflections(),
      envMapIntensity: 0.22,
    });
    this.mesh = new THREE.InstancedMesh(
      new RoundedBoxGeometry(size, size, size, 1, size * 0.12),
      material,
      count,
    );
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    // Its bounds are only measured once, and the cubes fly out of them.
    this.mesh.frustumCulled = false;

    this.scene.background = new THREE.Color(BACKGROUND);
    this.scene.fog = this.fog;
    this.addLights();
    this.addFloor();
    this.scene.add(this.mesh);
  }

  /** A bright studio that only shows up on the sides of the cubes. */
  private createReflections() {
    const generator = new THREE.PMREMGenerator(this.renderer);
    const studio = new RoomEnvironment();
    const { texture } = generator.fromScene(studio, 0.04);
    studio.dispose();
    generator.dispose();
    return texture;
  }

  private addLights() {
    const sun = new THREE.DirectionalLight("#fff", 2.4);
    // High up, so shadows land under the cubes instead of behind them.
    sun.position.set(4, 10, 3.5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0005;
    sun.shadow.camera = new THREE.OrthographicCamera(-7, 7, 7, -7, 1, 25);

    const rim = new THREE.PointLight("#ff5fa2", 30, 20);
    rim.position.set(-5, 2, -4);
    this.tint.position.set(0, -1.2, 0);
    const sky = new THREE.HemisphereLight("#9fb4ff", "#120d14", 0.55);
    this.scene.add(sky, sun, rim, this.tint, this.spark);
  }

  private addFloor() {
    const floor = new THREE.Mesh(
      // Big enough for its edge to always be lost in the fog.
      new THREE.CircleGeometry(45, 64),
      new THREE.MeshLambertMaterial({ color: "#3e404c" }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = FLOOR;
    floor.receiveShadow = true;
    this.scene.add(floor);
  }

  resize(width: number, height: number) {
    const isPortrait = width < height;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height);
    this.camera.aspect = width / height;
    this.camera.fov = isPortrait ? 55 : 42;
    this.camera.updateProjectionMatrix();

    const setback = isPortrait ? 15 : 11.5;
    this.restTilt = Math.atan2(CAMERA_HEIGHT, setback);
    this.distance = Math.hypot(CAMERA_HEIGHT, setback);
  }

  /** Points at the canvas, from -1 to 1 on each axis. */
  aim(x: number, y: number) {
    this.raycaster.setFromCamera(new THREE.Vector2(x, y), this.camera);
  }

  sweep(strength: number) {
    this.sweepStrength = Math.max(this.sweepStrength, strength);
  }

  hold() {
    this.heldFor = 0;
    this.cubes.pick(this.raycaster.ray, this.chargePoint);
  }

  cancelHold() {
    this.heldFor = null;
  }

  /** Lets go of the held cubes, and returns how charged they were. */
  release() {
    if (this.heldFor === null) return null;
    const charge = this.charge;
    this.heldFor = null;
    this.cubes.blast(this.chargePoint, 1 + charge * 1.6);
    this.spark.position.copy(this.chargePoint);
    this.spark.intensity = 20 + charge * 80;
    // A big blast starts in slow motion.
    this.pace = Math.min(this.pace, 1 - charge * 0.95);
    return charge;
  }

  private get charge() {
    const seconds = (this.heldFor ?? 0) - TAP_SECONDS;
    return clamp(seconds / CHARGE_SECONDS, 0, 1);
  }

  orbit(turn: number, tilt: number) {
    const { wantedView, restTilt } = this;
    wantedView.turn += turn;
    wantedView.tilt = clamp(
      wantedView.tilt + tilt,
      MIN_TILT - restTilt,
      MAX_TILT - restTilt,
    );
  }

  zoom(factor: number) {
    this.wantedView.zoom = clamp(this.wantedView.zoom * factor, 0.45, 1.6);
  }

  /** Moves everything along and draws it. Returns how many cubes were swept. */
  update(seconds: number, { isSlow, steering, ...arrangement }: StageState) {
    this.pace = damp(this.pace, isSlow ? SLOW_PACE : 1, 2.2, seconds);
    const pacedSeconds = seconds * this.pace;

    this.cubes.arrange(arrangement);
    const touched =
      this.sweepStrength > 0.02
        ? this.cubes.sweep(
            this.raycaster.ray,
            40 * this.sweepStrength * pacedSeconds,
          )
        : 0;
    this.sweepStrength *= Math.exp(-6 * seconds);

    this.spark.intensity *= Math.exp(-7 * seconds);
    if (this.heldFor !== null) {
      this.heldFor += seconds;
      this.cubes.pull(this.chargePoint, this.charge, pacedSeconds);
      this.spark.position.copy(this.chargePoint);
      this.spark.intensity = this.charge * 60;
    }

    this.cubes.step(pacedSeconds);
    this.tint.color.set(arrangement.colors[0]);
    this.target.y = damp(
      this.target.y,
      arrangement.isDropped ? PILE_TARGET : SHAPE_TARGET,
      2.5,
      seconds,
    );
    this.moveCamera(seconds, steering);
    this.drawCubes();
    this.renderer.render(this.scene, this.camera);
    return touched;
  }

  private moveCamera(seconds: number, steering: StageState["steering"]) {
    this.orbit(steering.turn * 1.6 * seconds, steering.tilt * seconds);

    const { view, wantedView } = this;
    view.turn = damp(view.turn, wantedView.turn, 9, seconds);
    view.tilt = damp(view.tilt, wantedView.tilt, 9, seconds);
    view.zoom = damp(view.zoom, wantedView.zoom, 9, seconds);
    // Otherwise the cubes would sink into it from far away.
    this.fog.near = FOG_START * view.zoom;
    this.fog.far = FOG_END * view.zoom;

    this.camera.position
      .setFromSphericalCoords(
        this.distance * view.zoom,
        Math.PI / 2 - this.restTilt - view.tilt,
        view.turn,
      )
      .add(this.target);
    this.camera.lookAt(this.target);
  }

  private drawCubes() {
    const matrix = new THREE.Matrix4();
    const scale = new THREE.Vector3().setScalar(this.cubes.scale);
    this.cubes.items.forEach(({ position, rotation, color }, index) => {
      this.mesh.setMatrixAt(index, matrix.compose(position, rotation, scale));
      this.mesh.setColorAt(index, color);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor!.needsUpdate = true;
  }

  dispose() {
    this.renderer.dispose();
    this.canvas.remove();
  }
}
