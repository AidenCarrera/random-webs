import * as THREE from "three";

const RADIUS = 0.15;
const BLINK_SECONDS = 0.17;
const CLOSED = 1.35;

const { damp } = THREE.MathUtils;

export type Mood = "calm" | "smug" | "worried" | "panicked" | "beaten" | "won";

type Look = {
  /** How far the lids are turned down, in radians. */
  lids: number;
  /** Above zero, the lids slope down to the outside. */
  slope: number;
  size: number;
  hasSmallPupils?: boolean;
};

const LOOKS: Record<Mood, Look> = {
  calm: { lids: -0.45, slope: 0, size: 1 },
  smug: { lids: 0.12, slope: -0.16, size: 1 },
  worried: { lids: -0.3, slope: 0.45, size: 1.05 },
  panicked: { lids: -1.1, slope: 0.3, size: 1.25, hasSmallPupils: true },
  beaten: { lids: 0.2, slope: 0.5, size: 1 },
  won: { lids: 0.3, slope: -0.1, size: 1.1 },
};

/** A cap that faces the front, as big as the angle. */
const createCap = (radius: number, angle: number) =>
  new THREE.SphereGeometry(radius, 28, 12, 0, Math.PI * 2, 0, angle).rotateX(
    Math.PI / 2,
  );

/** The pair of eyes on the computer's biggest tile. */
export class Eyes {
  readonly group = new THREE.Group();
  private white = new THREE.MeshPhysicalMaterial({
    color: "#fffdf8",
    roughness: 0.25,
    clearcoat: 1,
    envMapIntensity: 0.6,
  });
  private black = new THREE.MeshPhysicalMaterial({
    color: "#221a14",
    roughness: 0.2,
    clearcoat: 1,
  });
  private glint = new THREE.MeshBasicMaterial({ color: "#fff" });
  private ball = new THREE.SphereGeometry(RADIUS, 28, 20);
  private lid = new THREE.SphereGeometry(
    RADIUS * 1.08,
    28,
    12,
    0,
    Math.PI * 2,
    0,
    Math.PI / 2,
  );
  private pupil = createCap(RADIUS * 1.015, 0.72);
  private smallPupil = createCap(RADIUS * 1.015, 0.36);
  private dot = new THREE.SphereGeometry(RADIUS * 0.15, 10, 8);
  private sides: {
    side: number;
    pupil: THREE.Mesh;
    slope: THREE.Group;
    lid: THREE.Mesh;
  }[];

  private mood: Mood = "calm";
  private now = { ...LOOKS.calm, x: 0, y: 0 };
  private target = { x: 0, y: 0 };
  private blinkLeft = 0;

  /** The angle is how high the camera is, so the eyes can face it. */
  constructor(cameraAngle: number) {
    this.sides = [-1, 1].map((side) => {
      const socket = new THREE.Group();
      socket.position.set(side * RADIUS * 1.12, 0, 0);
      socket.rotation.x = -cameraAngle;
      const ball = new THREE.Mesh(this.ball, this.white);
      ball.castShadow = true;
      const pupil = new THREE.Mesh(this.pupil, this.black);
      const glint = new THREE.Mesh(this.dot, this.glint);
      glint.position.set(-0.3, 0.42, 0.86).setLength(RADIUS);
      const slope = new THREE.Group();
      const lid = new THREE.Mesh(this.lid);
      slope.add(lid);
      socket.add(ball, pupil, glint, slope);
      this.group.add(socket);
      return { side, pupil, slope, lid };
    });
    this.step(0);
  }

  /** The lids match the tile they're on. */
  setSkin(material: THREE.Material) {
    for (const { lid } of this.sides) lid.material = material;
  }

  feel(mood: Mood) {
    this.mood = mood;
    const { hasSmallPupils } = LOOKS[mood];
    for (const { pupil } of this.sides) {
      pupil.geometry = hasSmallPupils ? this.smallPupil : this.pupil;
    }
  }

  /** From -1 to 1, to the right and up the page. */
  lookTo(x: number, y: number) {
    const length = Math.max(1, Math.hypot(x, y));
    this.target = { x: x / length, y: y / length };
  }

  blink() {
    this.blinkLeft = BLINK_SECONDS;
  }

  step(seconds: number) {
    const { now, target } = this;
    const look = LOOKS[this.mood];
    now.lids = damp(now.lids, look.lids, 14, seconds);
    now.slope = damp(now.slope, look.slope, 14, seconds);
    now.size = damp(now.size, look.size, 14, seconds);
    now.x = damp(now.x, target.x, 18, seconds);
    now.y = damp(now.y, target.y, 18, seconds);
    this.blinkLeft = Math.max(0, this.blinkLeft - seconds);

    const blink = Math.sin((this.blinkLeft / BLINK_SECONDS) * Math.PI);
    const front = new THREE.Vector3(0, 0, 1);
    const gaze = new THREE.Vector3(now.x, now.y, 1.1).normalize();
    for (const { side, pupil, slope, lid } of this.sides) {
      pupil.quaternion.setFromUnitVectors(front, gaze);
      slope.rotation.z = -side * now.slope;
      lid.rotation.x = now.lids + (CLOSED - now.lids) * blink;
      slope.parent!.scale.setScalar(now.size);
    }
  }

  get isResting() {
    const { now, target } = this;
    const { lids, slope, size } = LOOKS[this.mood];
    const gap =
      Math.abs(now.lids - lids) +
      Math.abs(now.slope - slope) +
      Math.abs(now.size - size) +
      Math.abs(now.x - target.x) +
      Math.abs(now.y - target.y);
    return this.blinkLeft === 0 && gap < 0.01;
  }

  close() {
    const { white, black, glint, ball, lid, pupil, smallPupil, dot } = this;
    for (const part of [white, black, glint]) part.dispose();
    for (const part of [ball, lid, pupil, smallPupil, dot]) part.dispose();
  }
}
