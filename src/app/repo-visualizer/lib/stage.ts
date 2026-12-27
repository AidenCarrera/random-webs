import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";

import {
  DISC,
  Dots,
  FOLDER,
  FOLDER_WIDTH,
  GLOW,
  RING,
  Strands,
  type Uniforms,
} from "./batches";
import type { CameraRig, Size } from "./camera-rig";
import {
  FINISH_FRAGMENT,
  FINISH_VERTEX,
  SKY_FRAGMENT,
  SKY_VERTEX,
} from "./shaders";
import type { Show } from "./show";
import type { Folder } from "./tree";

const FILE_SIZE = 2.1;
const FLASH_STRENGTH = 0.8;
/** How many beams at once it takes to halve the brightness of a flash. */
const CROWDED = 45;
const BRANCH = new THREE.Color("#8fa3c8");
/** Too dark for the bloom, unless someone just came through. */
const ICON = new THREE.Color("#a9b8da");
const ROOT = new THREE.Color("#cfdcff");
const HALO = new THREE.Color("#7f9ff5");
const WHITE = new THREE.Color("#fff");

const start = new THREE.Vector2();
const bend = new THREE.Vector2();
const end = new THREE.Vector2();
const tint = new THREE.Color();
const endTint = new THREE.Color();

/** Mostly wood, so it isn't lost among the files. Pale right after a visit. */
const getBark = (
  { color }: Folder,
  heat: number,
  light: number,
  into: THREE.Color,
) =>
  into
    .copy(BRANCH)
    .lerp(color, 0.2)
    .lerp(ROOT, heat * 0.6)
    .multiplyScalar(light);

/** Draws a show, in light. */
export class Stage {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly composer: EffectComposer;
  private readonly bloom: UnrealBloomPass;
  private readonly scene = new THREE.Scene();
  private readonly uniforms = {
    uViewport: { value: new THREE.Vector2(1, 1) },
    uMiddle: { value: new THREE.Vector2() },
    /** In real pixels per unit. */
    uScale: { value: 1 },
    uMinWidth: { value: 1 },
    uMaxSize: { value: 512 },
  } satisfies Uniforms;
  private readonly branches = new Strands(this.uniforms, false);
  private readonly stems = new Strands(this.uniforms, false, 1);
  private readonly dots = new Dots(this.uniforms, false);
  private readonly glows = new Dots(this.uniforms, true);
  private readonly beams = new Strands(this.uniforms, true);
  private readonly trails = new Strands(this.uniforms, true, 3);

  /** From back to front. */
  private readonly batches = [
    this.branches,
    this.stems,
    this.trails,
    this.dots,
    this.beams,
    this.glows,
  ];

  constructor(
    readonly canvas: HTMLCanvasElement,
    private readonly rig: CameraRig,
  ) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      powerPreference: "high-performance",
    });
    this.renderer.setPixelRatio(1);
    const gl = this.renderer.getContext();
    this.uniforms.uMaxSize.value = Math.min(
      900,
      gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE)[1],
    );

    const sky = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        vertexShader: SKY_VERTEX,
        fragmentShader: SKY_FRAGMENT,
        uniforms: {
          uInner: { value: new THREE.Color("#131c33") },
          uOuter: { value: new THREE.Color("#04060b") },
        },
        depthTest: false,
        depthWrite: false,
      }),
    );
    sky.frustumCulled = false;
    [sky, ...this.batches.map(({ mesh }) => mesh)].forEach((mesh, order) => {
      mesh.renderOrder = order;
      this.scene.add(mesh);
    });

    this.composer = new EffectComposer(this.renderer);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.14, 0.3, 0.6);
    // The shaders place everything themselves.
    this.composer.addPass(new RenderPass(this.scene, new THREE.Camera()));
    this.composer.addPass(this.bloom);
    this.composer.addPass(
      new ShaderPass({
        uniforms: { tDiffuse: { value: null } },
        vertexShader: FINISH_VERTEX,
        fragmentShader: FINISH_FRAGMENT,
      }),
    );
  }

  /** In real pixels. `density` is how many of them make a CSS pixel. */
  resize({ width, height }: Size, density: number) {
    this.renderer.setSize(width, height, false);
    this.composer.setSize(width, height);
    this.uniforms.uViewport.value.set(width, height);
    this.uniforms.uMinWidth.value = density;
  }

  render(show: Show) {
    this.uniforms.uMiddle.value.copy(this.rig.middle);
    this.uniforms.uScale.value = this.rig.scale * this.uniforms.uMinWidth.value;
    for (const batch of this.batches) batch.clear();
    this.fillTree(show);
    this.fillLights(show);
    for (const batch of this.batches) batch.upload();

    this.composer.render();
  }

  private fillTree({ tree, effects }: Show) {
    const { branches, stems, dots, glows } = this;

    for (const folder of tree.folders) {
      const { parent, position, size, heat, count } = folder;
      if (parent) {
        const reach = parent.position.distanceTo(position);
        bend
          .copy(parent.position)
          .addScaledVector(parent.facing, parent.parent ? reach * 0.2 : 0)
          .lerp(position, parent.parent ? 0.35 : 0.5);
        const width = Math.min(2, 0.7 + Math.sqrt(count) * 0.06) * size;
        const alpha = (0.62 + heat * 0.3) * size;
        const light = 0.8 + heat * 0.25;
        branches.add(
          parent.position,
          bend,
          position,
          width * 1.3,
          width * 0.9,
          getBark(parent, heat, light, tint),
          alpha,
          getBark(folder, heat, light, endTint),
          alpha,
        );
      }
      // The root's own icon is on the overlay.
      if (!parent) glows.add(position, HALO, 36 * size, GLOW, 0.2 + heat * 0.1);
    }

    // Busy moments would burn out the picture otherwise.
    const flare = FLASH_STRENGTH / (1 + effects.beams.length / CROWDED);
    for (const file of tree.files) {
      const { position, size, flash, folder, color } = file;
      const strength = 1 + flash * flash * flare;
      const alpha = Math.min(1, size * 1.4);
      const swell = 1 + flash * 0.7;
      dots.add(
        position,
        tint.copy(color).lerp(WHITE, flash * 0.35),
        FILE_SIZE * size * swell,
        DISC,
        alpha,
        strength,
      );
      if (!file.isAlive) continue;
      stems.add(
        folder.position,
        folder.position,
        position,
        0.2,
        0.35,
        BRANCH,
        0.1 * size,
        color,
        (0.34 + flash * 0.5) * size,
      );
    }

    for (const { parent, position, size, heat, icon } of tree.folders) {
      if (!parent) continue;
      tint.copy(ICON).lerp(WHITE, heat);
      dots.add(position, tint, (icon / FOLDER_WIDTH) * size, FOLDER);
    }
  }

  private fillLights({ effects, runners }: Show) {
    const { glows, beams, trails } = this;

    for (const { life, color, runner, file } of effects.beams) {
      bend
        .copy(runner.position)
        .lerp(file.position, 0.5)
        .addScaledVector(file.folder.facing, 8);
      beams.add(
        runner.position,
        bend,
        file.position,
        0.4,
        1.2 * life,
        color,
        life * life * 0.5,
        color,
        life,
      );
    }
    for (const { life, color, file } of effects.rings) {
      const size = FILE_SIZE + (1 - life * life) * 12;
      glows.add(file.position, color, size, RING, life * life * 0.55);
    }
    for (const { life, color, position } of effects.sparks) {
      glows.add(position, color, 0.4 + life * 0.8, GLOW, life, 1.6);
    }

    for (const {
      trail,
      color,
      presence,
      energy,
      position,
    } of runners.values()) {
      if (presence < 0.02) continue;
      glows.add(position, color, 18 * presence, GLOW, 0.06 + energy * 0.12);
      // Bends at every point and joins halfway between them.
      start.copy(position);
      for (let index = 0; index < trail.length - 1; index++) {
        const from = 1 - index / (trail.length - 1);
        const to = 1 - (index + 1) / (trail.length - 1);
        const point = trail[index].position;
        end.copy(point).lerp(trail[index + 1].position, 0.5);
        trails.add(
          start,
          point,
          end,
          2.6 * from * presence,
          2.6 * to * presence,
          color,
          from * from * 0.5 * presence,
          color,
          to * to * 0.5 * presence,
        );
        start.copy(end);
      }
    }
  }

  dispose() {
    this.bloom.dispose();
    this.composer.dispose();
    this.renderer.dispose();
  }
}
