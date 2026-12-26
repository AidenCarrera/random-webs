import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

import { Eyes, type Mood } from "./eyes";
import {
  BOARD_SIZE,
  isStuck,
  WIN_VALUE,
  type Cell,
  type Direction,
  type Merge,
  type Move,
  type Tile,
} from "./game";
import { getLevel, getLook, WIN_LEVEL } from "./looks";
import type { Sound } from "./sound";

/** One cell is one unit wide. */
const BLOCK_WIDTH = 0.9;
const TRAY_WIDTH = BOARD_SIZE + 0.14;
const RIM_WIDTH = 0.2;
const RIM_HEIGHT = 0.2;
const TRAY_DEPTH = 0.3;

const FIELD_OF_VIEW = 26;
const CAMERA_ANGLE = 1.13;
const CAMERA_DISTANCE = 10.7;
const MAX_PIXEL_RATIO = 2;

const GRAVITY = 34;
const SLAM_SECONDS = 0.1;
const THINK_SECONDS = 0.2;
const SLIDE_SECONDS = 0.13;
/** How high your tile floats. */
const HAND_HEIGHT = 0.6;
/** The last thing a stuck computer does is try everything, faster and faster. */
const TRIES: Direction[] = [
  "left",
  "right",
  "up",
  "down",
  "left",
  "right",
  "left",
  "right",
  "left",
];
const LEAN = 0.13;
const MAX_CHIPS = 260;
const MAX_FRAME_SECONDS = 1 / 4;
const MAX_PHYSICS_SECONDS = 1 / 20;
const STEP_SECONDS = 1 / 120;

const { clamp, damp, lerp } = THREE.MathUtils;

/** Which way a direction points, across the tray and toward us. */
const HEADINGS: Record<Direction, { x: number; z: number }> = {
  up: { x: 0, z: -1 },
  down: { x: 0, z: 1 },
  left: { x: -1, z: 0 },
  right: { x: 1, z: 0 },
};

class Spring {
  value = 0;
  speed = 0;
  target = 0;

  constructor(
    private stiffness: number,
    private damping: number,
  ) {}

  step(seconds: number) {
    const pull = (this.target - this.value) * this.stiffness;
    this.speed += (pull - this.speed * this.damping) * seconds;
    this.value += this.speed * seconds;
  }

  get isResting() {
    return (
      Math.abs(this.speed) < 0.002 &&
      Math.abs(this.value - this.target) < 0.0005
    );
  }
}

type Block = {
  group: THREE.Group;
  body: THREE.Mesh;
  label: THREE.Mesh;
  value: number;
  height: number;
  /** How far it is off the tray. */
  y: number;
  fallSpeed: number;
  /** Something else is moving it. */
  isLifted: boolean;
  stretch: Spring;
};

/** A block that got thrown off the tray. */
type Tossed = {
  group: THREE.Group;
  velocity: THREE.Vector3;
  spin: THREE.Vector3;
  left: number;
};

type Chip = { position: THREE.Vector3; velocity: THREE.Vector3; left: number };

type Step = {
  seconds: number;
  start?: () => void;
  /** Gets how much of the step is done, from 0 to 1. */
  update?: (progress: number) => void;
  end?: () => void;
  hasStarted?: boolean;
};

type SceneOptions = {
  canvas: HTMLCanvasElement;
  /** The part of the page that the tray has to fit in. */
  stage: HTMLElement;
  sound: Sound;
  fontFamily: string;
  isCalm: boolean;
  /** The computer made it to 2048. */
  onWin: () => void;
  onIdle: () => void;
};

const toPlace = (index: number) => index - (BOARD_SIZE - 1) / 2;

function traceRoundedSquare<T extends THREE.Path>(
  path: T,
  width: number,
  radius: number,
  x = 0,
  y = 0,
) {
  const half = width / 2;
  const inner = half - radius;
  path.moveTo(x - inner, y - half);
  path.lineTo(x + inner, y - half);
  path.absarc(x + inner, y - inner, radius, -Math.PI / 2, 0, false);
  path.absarc(x + inner, y + inner, radius, 0, Math.PI / 2, false);
  path.absarc(x - inner, y + inner, radius, Math.PI / 2, Math.PI, false);
  path.absarc(x - inner, y - inner, radius, Math.PI, Math.PI * 1.5, false);
  return path;
}

/** The tray and its blocks. Only draws while something is moving. */
export class GameScene {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(FIELD_OF_VIEW, 1, 1, 60);
  private tray = new THREE.Group();
  private blocks = new Map<number, Block>();
  private tossed: Tossed[] = [];
  private looks = new Map<number, ReturnType<GameScene["createLook"]>>();
  private labelGeometry = new THREE.PlaneGeometry(
    BLOCK_WIDTH * 0.9,
    BLOCK_WIDTH * 0.9,
  );

  private chips: Chip[] = [];
  private nextChip = 0;
  private chipMesh: THREE.InstancedMesh;
  private flash = new THREE.PointLight("#ffd27a", 0, 5, 1.4);

  private eyes = new Eyes(CAMERA_ANGLE);
  private eyesSize = new Spring(300, 15);
  private king?: Block;
  private mood: Mood = "calm";
  private blinkTimer = 0;

  private hand: Block;
  private handSize = 0;
  private aimed: Cell | null = null;
  private marker = new THREE.Mesh(
    new THREE.ShapeGeometry(
      traceRoundedSquare(new THREE.Shape(), BLOCK_WIDTH, 0.09),
    ),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.6 }),
  );

  private leanX = new Spring(170, 11);
  private leanZ = new Spring(170, 11);
  private dip = new Spring(320, 16);

  private steps: Step[] = [];
  private elapsed = 0;

  private frame = 0;
  private lastTime = 0;
  private observer = new ResizeObserver(() => this.resize());

  constructor(private options: SceneOptions) {
    this.renderer = new THREE.WebGLRenderer({
      canvas: options.canvas,
      alpha: true,
      antialias: true,
    });
    // Keeps the colors of the tiles as they are.
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.shadowMap.enabled = true;

    const generator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = this.createReflections(generator);
    generator.dispose();

    this.chipMesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 0.6, 1),
      new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.2 }),
      MAX_CHIPS,
    );
    this.chipMesh.frustumCulled = false;
    this.chipMesh.castShadow = true;
    this.chips = Array.from({ length: MAX_CHIPS }, (_, index) => {
      this.chipMesh.setColorAt(index, new THREE.Color("#fff"));
      return {
        position: new THREE.Vector3(),
        velocity: new THREE.Vector3(),
        left: 0,
      };
    });
    this.placeChips();

    this.addLights();
    this.addTray();
    this.hand = this.createBlock(2);
    this.tray.add(this.chipMesh, this.flash, this.hand.group, this.marker);
    this.marker.rotation.x = -Math.PI / 2;
    this.marker.position.y = 0.006;
    this.eyes.group.position.z = -0.2;
    this.blinkLater();
    this.scene.add(this.tray);

    this.camera.position.set(
      0,
      Math.sin(CAMERA_ANGLE) * CAMERA_DISTANCE,
      Math.cos(CAMERA_ANGLE) * CAMERA_DISTANCE,
    );
    // Tall blocks reach up the page, so the tray sits a little low.
    this.camera.lookAt(0, 0, 0.08);

    // Phones drop the picture while the page is in the background.
    options.canvas.addEventListener("webglcontextrestored", this.wake);
    this.observer.observe(options.canvas);
    this.observer.observe(options.stage);
  }

  /** Strips of light that run across the gold whenever the tray tips. */
  private createReflections(generator: THREE.PMREMGenerator) {
    const studio = new THREE.Scene();
    studio.background = new THREE.Color("#6d5a48");
    const strip = new THREE.PlaneGeometry(1, 1);
    const addStrip = (
      [x, y, z]: [number, number, number],
      width: number,
      length: number,
      brightness: number,
    ) => {
      const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
      material.color.set("#fff0d8").multiplyScalar(brightness);
      const mesh = new THREE.Mesh(strip, material);
      mesh.scale.set(width, length, 1);
      mesh.position.set(x, y, z);
      mesh.lookAt(0, 0, 0);
      mesh.rotateZ(0.6);
      studio.add(mesh);
    };
    addStrip([-0.6, 9, -4.6], 0.9, 14, 7);
    addStrip([2.6, 9, -3.4], 0.35, 14, 5);
    addStrip([0, 3, 10], 14, 3, 1.6);
    addStrip([-10, 3, 0], 10, 4, 2);
    const { texture } = generator.fromScene(studio, 0.01);
    studio.traverse((object) => {
      if (object instanceof THREE.Mesh) object.material.dispose();
    });
    strip.dispose();
    return texture;
  }

  private addLights() {
    const sun = new THREE.DirectionalLight("#fff6e9", 2.1);
    sun.position.set(-4.5, 10, -3.5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera = new THREE.OrthographicCamera(-4, 4, 4, -4, 1, 25);
    sun.shadow.normalBias = 0.02;
    sun.shadow.radius = 2.5;
    this.scene.add(sun, new THREE.HemisphereLight("#ffffff", "#d9bd9c", 0.75));

    const table = new THREE.Mesh(
      new THREE.PlaneGeometry(60, 60),
      new THREE.ShadowMaterial({ color: "#6b4f35", opacity: 0.26 }),
    );
    table.rotation.x = -Math.PI / 2;
    table.position.y = -TRAY_DEPTH;
    table.receiveShadow = true;
    this.scene.add(table);
  }

  private addTray() {
    const outside = traceRoundedSquare(
      new THREE.Shape(),
      TRAY_WIDTH + RIM_WIDTH * 2,
      0.28,
    );
    const base = new THREE.ExtrudeGeometry(outside, {
      depth: TRAY_DEPTH - 0.06,
      bevelSize: 0,
      bevelThickness: 0,
      curveSegments: 12,
    });
    const ring = outside.clone();
    ring.holes.push(traceRoundedSquare(new THREE.Path(), TRAY_WIDTH, 0.12));
    const rim = new THREE.ExtrudeGeometry(ring, {
      depth: RIM_HEIGHT - 0.04,
      bevelSize: 0.035,
      bevelOffset: -0.035,
      bevelThickness: 0.04,
      bevelSegments: 4,
      curveSegments: 12,
    });
    const cells = new THREE.ShapeGeometry(
      Array.from({ length: BOARD_SIZE ** 2 }, (_, cell) =>
        traceRoundedSquare(
          new THREE.Shape(),
          BLOCK_WIDTH,
          0.09,
          toPlace(cell % BOARD_SIZE),
          toPlace(Math.floor(cell / BOARD_SIZE)),
        ),
      ),
    );

    const paint = new THREE.MeshStandardMaterial({
      color: "#8d7560",
      roughness: 0.5,
    });
    const lighter = new THREE.MeshStandardMaterial({
      color: "#a8937f",
      roughness: 0.7,
    });
    const parts = [
      { mesh: new THREE.Mesh(base, paint), y: -TRAY_DEPTH + 0.05 },
      { mesh: new THREE.Mesh(rim, paint), y: 0 },
      { mesh: new THREE.Mesh(cells, lighter), y: 0.002 },
    ];
    for (const { mesh, y } of parts) {
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = y;
      mesh.receiveShadow = true;
      mesh.castShadow = true;
      this.tray.add(mesh);
    }
  }

  private createLook(value: number) {
    const { color, ink, height, isGold, isBeyond, polish, level } =
      getLook(value);
    const material = new THREE.MeshPhysicalMaterial({
      color,
      roughness: isGold ? lerp(0.36, 0.16, polish) : 0.42,
      metalness: isGold ? lerp(0.7, 0.95, polish) : 0,
      clearcoat: isGold ? 0 : 0.35,
      clearcoatRoughness: 0.25,
      envMapIntensity: isGold ? 1.7 : 0.6,
    });
    if (level === WIN_LEVEL) {
      material.emissive.set("#ff9d00");
      material.emissiveIntensity = 0.28;
    }
    if (isBeyond) material.roughness = 0.12;

    const size = 256;
    const sheet = document.createElement("canvas");
    sheet.width = sheet.height = size;
    const context = sheet.getContext("2d")!;
    const text = String(value);
    const scale = [0.66, 0.62, 0.49, 0.37, 0.31][text.length - 1] ?? 0.27;
    context.font = `800 ${size * scale}px ${this.options.fontFamily}`;
    context.textAlign = "center";
    context.textBaseline = "alphabetic";
    context.letterSpacing = `${-size * scale * 0.03}px`;
    const { actualBoundingBoxAscent: ascent } = context.measureText("8");
    const y = size / 2 + ascent / 2;
    // A bright edge below makes the number look pressed in.
    context.fillStyle = `rgba(255, 255, 255, ${isGold || level < 3 ? 0.5 : 0})`;
    context.fillText(text, size / 2, y + 2.5);
    context.fillStyle = ink;
    context.fillText(text, size / 2, y);

    const map = new THREE.CanvasTexture(sheet);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    return {
      height,
      geometry: new RoundedBoxGeometry(
        BLOCK_WIDTH,
        height,
        BLOCK_WIDTH,
        4,
        0.075,
      ),
      material,
      label: new THREE.MeshStandardMaterial({
        map,
        transparent: true,
        depthWrite: false,
        roughness: 0.6,
        // Keeps the white numbers white.
        emissive: isGold || level < 3 ? "#000" : "#fff",
        emissiveMap: map,
        emissiveIntensity: 0.3,
      }),
    };
  }

  private setValue(block: Block, value: number) {
    let look = this.looks.get(value);
    if (!look) {
      look = this.createLook(value);
      this.looks.set(value, look);
    }
    block.value = value;
    block.height = look.height;
    block.body.geometry = look.geometry;
    block.body.material = look.material;
    block.label.material = look.label;
    block.label.position.y = look.height / 2 + 0.002;
    if (block === this.king) this.placeEyes(block);
  }

  private createBlock(value: number) {
    const block: Block = {
      group: new THREE.Group(),
      body: new THREE.Mesh(),
      label: new THREE.Mesh(this.labelGeometry),
      value,
      height: 0,
      y: 0,
      fallSpeed: 0,
      isLifted: false,
      stretch: new Spring(420, 17),
    };
    block.body.castShadow = block.body.receiveShadow = true;
    block.label.receiveShadow = true;
    block.label.rotation.x = -Math.PI / 2;
    block.group.add(block.body, block.label);
    this.setValue(block, value);
    return block;
  }

  private addBlock({ id, value, row, col }: Tile, y: number) {
    const block = this.createBlock(value);
    block.y = y;
    block.group.position.set(toPlace(col), 0, toPlace(row));
    this.blocks.set(id, block);
    this.tray.add(block.group);
    this.placeBlock(block);
    return block;
  }

  private removeBlock(id: number) {
    const block = this.blocks.get(id);
    if (block) this.tray.remove(block.group);
    this.blocks.delete(id);
  }

  /** The biggest tile gets the eyes, and keeps them until it's beaten. */
  private crown() {
    const blocks = [...this.blocks.values()];
    const top = Math.max(0, ...blocks.map(({ value }) => value));
    const isStillKing =
      this.king && blocks.includes(this.king) && this.king.value === top;
    if (isStillKing) return;

    const old = this.king;
    this.king = blocks.find(({ value }) => value === top);
    if (old) {
      old.group.rotation.y = 0;
      old.label.scale.setScalar(1);
      old.label.position.z = 0;
    }
    if (!this.king) return;
    this.king.group.add(this.eyes.group);
    // Makes room for the eyes.
    this.king.label.scale.setScalar(0.76);
    this.king.label.position.z = 0.14;
    this.placeEyes(this.king);
    this.eyesSize.value = 0;
    this.eyesSize.target = 1;
  }

  private placeEyes({ height, body }: Block) {
    this.eyes.group.position.y = height / 2 + 0.05;
    this.eyes.setSkin(body.material as THREE.Material);
  }

  private feel(mood: Mood) {
    this.mood = mood;
    this.eyes.feel(mood);
  }

  /** How the computer feels about what it has to work with. */
  private feelBoard(tiles: Tile[], hasGrown: boolean) {
    const free = BOARD_SIZE ** 2 - tiles.length;
    if (tiles.some(({ value }) => value >= WIN_VALUE)) this.feel("won");
    else if (isStuck(tiles)) this.feel("beaten");
    else if (free <= 2) this.feel("panicked");
    else if (hasGrown) this.feel("smug");
    else this.feel(free <= 4 ? "worried" : "calm");
  }

  private blinkLater() {
    this.blinkTimer = window.setTimeout(
      () => {
        this.eyes.blink();
        this.wake();
        this.blinkLater();
      },
      1800 + Math.random() * 3600,
    );
  }

  private get isBusy() {
    return this.steps.length > 0;
  }

  private get isHandShown() {
    const isOver = this.mood === "beaten" || this.mood === "won";
    return this.aimed !== null && !this.isBusy && !isOver;
  }

  /** Changes the tile in your hand. */
  hold(value: number) {
    if (value === this.hand.value) return;
    this.setValue(this.hand, value);
    this.hand.stretch.speed = 4;
    this.wake();
  }

  /** Floats your tile over a cell, or puts it away. */
  aim(cell: Cell | null) {
    this.aimed = cell;
    this.wake();
  }

  /** The cell at a point on the page. */
  cellAt(x: number, y: number): Cell | null {
    const box = this.options.canvas.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(
      new THREE.Vector2(
        ((x - box.left) / box.width) * 2 - 1,
        1 - ((y - box.top) / box.height) * 2,
      ),
      this.camera,
    );
    const point = ray.ray.intersectPlane(
      new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.1),
      new THREE.Vector3(),
    );
    if (!point) return null;
    // The rim counts as the cell next to it.
    const reach = BOARD_SIZE / 2 + RIM_WIDTH + 0.1;
    if (Math.max(Math.abs(point.x), Math.abs(point.z)) > reach) return null;
    const toIndex = (place: number) =>
      clamp(Math.floor(place + BOARD_SIZE / 2), 0, BOARD_SIZE - 1);
    return { row: toIndex(point.z), col: toIndex(point.x) };
  }

  private lookAt(cell: Cell) {
    if (!this.king) return;
    const { x, z } = this.king.group.position;
    this.eyes.lookTo(
      (toPlace(cell.col) - x) * 0.7,
      (z - toPlace(cell.row)) * 0.7,
    );
  }

  /** Throws out whatever is there and drops in these. */
  reset(tiles: Tile[]) {
    this.steps = [];
    this.elapsed = 0;
    const isTossing = this.blocks.size > 0 && !this.options.isCalm;
    for (const [id, block] of this.blocks) {
      if (isTossing) this.toss(block);
      else this.removeBlock(id);
    }
    this.blocks.clear();
    this.king = undefined;
    this.leanTo(0, 0);
    if (isTossing) {
      this.dip.speed += 9;
      this.leanX.speed += 3.2;
      this.options.sound.knock(1);
    }

    if (this.options.isCalm) {
      for (const tile of tiles) this.addBlock(tile, 0);
    } else {
      this.steps.push({ seconds: isTossing ? 0.42 : 0 });
      const ordered = tiles.toSorted((a, b) => a.row - b.row || a.col - b.col);
      for (const tile of ordered) {
        this.steps.push({
          seconds: 0.05,
          end: () => void this.addBlock(tile, 2.4),
        });
      }
    }
    this.steps.push({
      seconds: 0,
      end: () => {
        this.crown();
        this.feelBoard(tiles, false);
        this.options.onIdle();
      },
    });
    this.wake();
  }

  private toss({ group }: Block) {
    this.scene.attach(group);
    const { x, z } = group.position;
    const random = (size: number) => (Math.random() - 0.5) * size;
    this.tossed.push({
      group,
      velocity: new THREE.Vector3(
        x * 2.6 + random(4),
        8 + Math.random() * 4,
        z * 2.2 + random(4),
      ),
      spin: new THREE.Vector3(random(16), random(10), random(16)),
      left: 0.95,
    });
  }

  /** Your tile comes down, then the computer slides. */
  turn(tile: Tile, move: Move, direction: Direction) {
    const { slid, merges, tiles } = move;
    const { isCalm, sound } = this.options;
    const heading = HEADINGS[direction];
    this.slam(tile);
    this.steps.push({
      seconds: THINK_SECONDS,
      update: (progress) => {
        if (progress > 0.4) this.eyes.lookTo(heading.x, -heading.z);
      },
    });

    let paths: { block: Block; from: THREE.Vector3; to: THREE.Vector3 }[] = [];
    this.steps.push({
      seconds: SLIDE_SECONDS,
      start: () => {
        paths = slid.flatMap(({ id, row, col }) => {
          const block = this.blocks.get(id);
          if (!block) return [];
          const from = block.group.position.clone();
          return {
            block,
            from,
            to: new THREE.Vector3(toPlace(col), 0, toPlace(row)),
          };
        });
        this.leanTo(heading.x, heading.z);
      },
      update: (progress) => {
        // Speeds up like something going downhill.
        const share = isCalm ? progress : progress ** 1.6;
        for (const { block, from, to } of paths) {
          block.group.position.x = lerp(from.x, to.x, share);
          block.group.position.z = lerp(from.z, to.z, share);
        }
      },
      end: () => {
        this.leanTo(0, 0);
        const moved = paths.filter(
          ({ from, to }) => from.x !== to.x || from.z !== to.z,
        );
        const heaviest = Math.max(
          0,
          ...moved.map(({ block }) => getLevel(block.value)),
        );
        sound.knock(heaviest / 14);
        const before = this.king?.value ?? 0;
        for (const merge of merges) this.land(merge);
        this.crown();
        this.feelBoard(tiles, (this.king?.value ?? 0) > before);
        if (this.mood === "won") {
          if (this.king && !isCalm) this.king.fallSpeed = 7;
          this.options.onWin();
        }
        this.options.onIdle();
      },
    });
    this.wake();
  }

  /** Your tile comes down, and the computer can't slide any more. */
  lose(tile: Tile) {
    const { isCalm, sound } = this.options;
    this.slam(tile);
    this.steps.push({
      seconds: 0.45,
      start: () => this.feel("panicked"),
    });
    if (!isCalm) {
      TRIES.forEach((direction, index) => {
        const { x, z } = HEADINGS[direction];
        this.steps.push({
          seconds: 0.27 - index * 0.02,
          start: () => {
            this.eyes.lookTo(x, -z);
            this.leanTo(x * 0.8, z * 0.8);
          },
          end: () => sound.knock(0.2 + index * 0.05),
        });
      });
    }
    this.steps.push({
      seconds: 0.5,
      start: () => {
        this.leanTo(0, 0);
        this.eyes.lookTo(0, 0);
      },
      end: () => {
        this.feel("beaten");
        if (!isCalm) this.dip.speed -= 3;
      },
    });
    for (const note of [6, 4, 2, 0]) {
      this.steps.push({ seconds: 0.13, end: () => sound.note(note, 0.22) });
    }
    this.steps.push({ seconds: 0, end: () => this.options.onIdle() });
    this.wake();
  }

  private slam(tile: Tile) {
    let block: Block;
    this.steps.push({
      seconds: SLAM_SECONDS,
      start: () => {
        block = this.addBlock(tile, HAND_HEIGHT);
        block.isLifted = true;
        this.handSize = 0;
        this.lookAt(tile);
      },
      update: (progress) => {
        block.y = HAND_HEIGHT * (1 - progress ** 2);
      },
      end: () => {
        const { isCalm, sound } = this.options;
        block.y = 0;
        block.isLifted = false;
        sound.knock(0.35 + getLevel(tile.value) * 0.08);
        if (!isCalm) {
          block.stretch.value = -0.3;
          this.dip.speed -= 1.5;
          this.leanX.speed += block.group.position.z * 0.4;
          this.leanZ.speed -= block.group.position.x * 0.4;
          this.scatter(block, 5, 0);
          this.jolt(block);
        }
        this.crown();
      },
    });
  }

  /** Turns two blocks into one, with a bang that fits its size. */
  private land({ id, gone, value }: Merge) {
    const { sound, isCalm } = this.options;
    const block = this.blocks.get(id);
    this.removeBlock(gone);
    if (!block) return;
    this.setValue(block, value);

    const level = getLevel(value);
    sound.note(level + 1, 0.17 + level * 0.01);
    if (isCalm) return;
    const force = level / WIN_LEVEL;
    block.stretch.value = 0.1;
    block.stretch.speed = 5;
    this.dip.speed -= 0.5 + force * 2.2;
    this.leanX.speed += block.group.position.z * force * 0.35;
    this.leanZ.speed -= block.group.position.x * force * 0.35;
    this.scatter(block, 4 + level, force);
    this.flash.position.copy(block.group.position).setY(1.1);
    this.flash.intensity = Math.max(this.flash.intensity, force * 9);
  }

  /** Bumps the blocks around a landing into the air. */
  private jolt(source: Block) {
    for (const block of this.blocks.values()) {
      if (block === source || block.y > 0) continue;
      const distance = source.group.position.distanceTo(block.group.position);
      block.fallSpeed = 2 / Math.max(1, distance);
    }
  }

  private scatter(
    { group, value, height }: Block,
    count: number,
    force: number,
  ) {
    const color = new THREE.Color(getLook(value).color);
    for (let i = 0; i < count; i++) {
      const index = this.nextChip;
      const chip = this.chips[index];
      this.nextChip = (index + 1) % MAX_CHIPS;
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.4 + Math.random() * (2 + force * 2.4);
      const reach = BLOCK_WIDTH / 2;
      chip.position.set(
        group.position.x + Math.cos(angle) * reach,
        height * Math.random(),
        group.position.z + Math.sin(angle) * reach,
      );
      chip.velocity.set(
        Math.cos(angle) * speed,
        2.5 + Math.random() * (3 + force * 2.5),
        Math.sin(angle) * speed,
      );
      chip.left = 0.4 + Math.random() * 0.5;
      this.chipMesh.setColorAt(index, color);
    }
    this.chipMesh.instanceColor!.needsUpdate = true;
  }

  /** Tips the tray, by -1 to 1 each way. */
  private leanTo(x: number, z: number) {
    if (this.options.isCalm) return;
    this.leanX.target = z * LEAN;
    this.leanZ.target = -x * LEAN;
    this.wake();
  }

  /** A bump for a cell that's taken. */
  refuse() {
    this.options.sound.knock(0);
    if (!this.options.isCalm) this.hand.stretch.speed = -5;
    this.wake();
  }

  private resize() {
    const { canvas, stage } = this.options;
    const area = canvas.getBoundingClientRect();
    const box = stage.getBoundingClientRect();
    if (!area.width || !area.height || !box.width || !box.height) return;
    this.renderer.setPixelRatio(
      Math.min(MAX_PIXEL_RATIO, window.devicePixelRatio),
    );
    this.renderer.setSize(area.width, area.height, false);
    // The camera is framed on the stage, and shows the rest of the page too.
    this.camera.aspect = box.width / box.height;
    this.camera.setViewOffset(
      box.width,
      box.height,
      area.left - box.left,
      area.top - box.top,
      area.width,
      area.height,
    );
    this.draw();
  }

  private wake = () => {
    if (this.frame) return;
    this.lastTime = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  };

  private tick = (time: number) => {
    const seconds = clamp((time - this.lastTime) / 1000, 0, MAX_FRAME_SECONDS);
    this.lastTime = time;
    this.runSteps(seconds);
    const physics = Math.min(seconds, MAX_PHYSICS_SECONDS);
    for (let left = physics; left > 0; left -= STEP_SECONDS) {
      this.moveThings(Math.min(left, STEP_SECONDS));
    }
    this.draw();
    this.frame = this.isResting ? 0 : requestAnimationFrame(this.tick);
  };

  private runSteps(seconds: number) {
    this.elapsed += seconds;
    while (this.steps.length > 0) {
      const step = this.steps[0];
      if (!step.hasStarted) {
        step.hasStarted = true;
        step.start?.();
      }
      const progress =
        step.seconds > 0 ? Math.min(1, this.elapsed / step.seconds) : 1;
      step.update?.(progress);
      if (progress < 1) return;
      this.elapsed -= step.seconds;
      this.steps.shift();
      step.end?.();
    }
    this.elapsed = 0;
  }

  private moveThings(seconds: number) {
    this.moveHand(seconds);
    this.eyesSize.step(seconds);
    this.eyes.step(seconds);
    this.leanX.step(seconds);
    this.leanZ.step(seconds);
    this.dip.step(seconds);
    this.flash.intensity *= Math.exp(-seconds * 7);
    if (this.flash.intensity < 0.02) this.flash.intensity = 0;

    for (const block of this.blocks.values()) {
      if (block.isLifted) continue;
      block.stretch.step(seconds);
      if (block.y === 0 && block.fallSpeed === 0) continue;
      block.fallSpeed -= GRAVITY * seconds;
      block.y += block.fallSpeed * seconds;
      if (block.y > 0) continue;
      block.y = 0;
      if (block.fallSpeed < -4) {
        this.options.sound.knock(getLevel(block.value) / 14);
        block.stretch.speed = block.fallSpeed * 0.3;
      }
      block.fallSpeed = block.fallSpeed < -2 ? block.fallSpeed * -0.3 : 0;
    }

    for (const chip of this.chips) {
      if (chip.left <= 0) continue;
      chip.left -= seconds;
      chip.velocity.y -= GRAVITY * 0.5 * seconds;
      chip.position.addScaledVector(chip.velocity, seconds);
      if (chip.position.y < 0.04 && chip.velocity.y < 0) {
        chip.position.y = 0.04;
        chip.velocity.multiplyScalar(0.5).setY(-chip.velocity.y * 0.8);
      }
    }

    this.tossed = this.tossed.filter((item) => {
      item.left -= seconds;
      item.velocity.y -= GRAVITY * 0.75 * seconds;
      item.group.position.addScaledVector(item.velocity, seconds);
      item.group.rotation.x += item.spin.x * seconds;
      item.group.rotation.y += item.spin.y * seconds;
      item.group.rotation.z += item.spin.z * seconds;
      item.group.scale.setScalar(clamp(item.left / 0.25, 0.001, 1));
      if (item.left <= 0) this.scene.remove(item.group);
      return item.left > 0;
    });
  }

  private get isResting() {
    return (
      this.steps.length === 0 &&
      this.tossed.length === 0 &&
      this.flash.intensity === 0 &&
      this.isHandResting &&
      this.eyes.isResting &&
      this.eyesSize.isResting &&
      !this.isTrembling &&
      this.leanX.isResting &&
      this.leanZ.isResting &&
      this.dip.isResting &&
      this.chips.every(({ left }) => left <= 0) &&
      [...this.blocks.values()].every(
        ({ y, fallSpeed, stretch }) =>
          y === 0 && fallSpeed === 0 && stretch.isResting,
      )
    );
  }

  private moveHand(seconds: number) {
    const { hand, aimed, blocks, marker } = this;
    const isShown = this.isHandShown;
    if (!this.isBusy) {
      if (aimed && isShown) this.lookAt(aimed);
      else this.eyes.lookTo(0, this.mood === "beaten" ? -0.4 : 0);
    }
    hand.stretch.step(seconds);
    this.handSize = damp(this.handSize, isShown ? 1 : 0, 26, seconds);
    marker.visible = false;
    if (!aimed || !isShown) return;

    const x = toPlace(aimed.col);
    const z = toPlace(aimed.row);
    const below = [...blocks.values()].find(
      ({ group }) => group.position.x === x && group.position.z === z,
    );
    const { position } = hand.group;
    const y = HAND_HEIGHT + (below?.height ?? 0);
    // Comes back where it's needed instead of flying in.
    const speed = this.handSize < 0.3 ? 1000 : 24;
    position.x = damp(position.x, x, speed, seconds);
    position.z = damp(position.z, z, speed, seconds);
    hand.y = damp(hand.y, y, speed, seconds);
    marker.visible = !below;
    marker.position.x = x;
    marker.position.z = z;
    marker.material.color.set(getLook(hand.value).color);
  }

  private get isHandResting() {
    const { hand, handSize, aimed } = this;
    const isShown = this.isHandShown;
    if (Math.abs(handSize - (isShown ? 1 : 0)) > 0.002) return false;
    if (!aimed || !isShown) return true;
    const { x, z } = hand.group.position;
    const gap =
      Math.abs(x - toPlace(aimed.col)) + Math.abs(z - toPlace(aimed.row));
    return gap < 0.002 && hand.stretch.isResting;
  }

  private placeBlock({ group, height, y, stretch }: Block) {
    const tall = clamp(1 + stretch.value, 0.5, 1.6);
    const wide = 1 / Math.sqrt(tall);
    group.scale.set(wide, tall, wide);
    group.position.y = y + (height * tall) / 2;
  }

  private get isTrembling() {
    return this.mood === "panicked" && !this.options.isCalm && !!this.king;
  }

  private placeChips() {
    const matrix = new THREE.Matrix4();
    const turn = new THREE.Quaternion();
    const angles = new THREE.Euler();
    const scale = new THREE.Vector3();
    this.chips.forEach(({ position, left }, index) => {
      scale.setScalar(left > 0 ? 0.09 * Math.min(1, left / 0.25) : 0);
      angles.set(left * 14 + index, index, left * 9);
      matrix.compose(position, turn.setFromEuler(angles), scale);
      this.chipMesh.setMatrixAt(index, matrix);
    });
    this.chipMesh.instanceMatrix.needsUpdate = true;
  }

  private draw() {
    this.tray.rotation.set(this.leanX.value, 0, this.leanZ.value);
    this.tray.position.y = this.dip.value * 0.6;
    for (const block of this.blocks.values()) this.placeBlock(block);
    this.placeBlock(this.hand);
    this.hand.group.scale.multiplyScalar(Math.max(0.001, this.handSize));
    this.hand.group.visible = this.handSize > 0.01;
    this.eyes.group.scale.setScalar(Math.max(0.001, this.eyesSize.value));
    if (this.king) {
      this.king.group.rotation.y = this.isTrembling
        ? Math.sin(this.lastTime * 0.055) * 0.035
        : 0;
    }
    this.placeChips();
    this.renderer.render(this.scene, this.camera);
  }

  close() {
    cancelAnimationFrame(this.frame);
    clearTimeout(this.blinkTimer);
    this.eyes.close();
    this.observer.disconnect();
    this.options.canvas.removeEventListener("webglcontextrestored", this.wake);
    for (const { geometry, material, label } of this.looks.values()) {
      geometry.dispose();
      material.dispose();
      label.map?.dispose();
      label.dispose();
    }
    this.labelGeometry.dispose();
    this.scene.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      object.geometry.dispose();
      (object.material as THREE.Material).dispose();
    });
    this.scene.environment?.dispose();
    this.renderer.dispose();
  }
}
