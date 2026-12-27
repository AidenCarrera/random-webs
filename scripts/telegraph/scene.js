import * as THREE from "three";
import { RGBELoader } from "three/examples/jsm/loaders/RGBELoader.js";
import { WebGLPathTracer } from "three-gpu-pathtracer";

import { LAYOUTS } from "./layouts.js";
import { createMachine } from "./machine.js";
import { createMaterials } from "./materials.js";

function createAreaLight(color, intensity, [width, height], position) {
  const light = new THREE.RectAreaLight(color, intensity, width, height);
  light.position.set(...position);
  light.lookAt(0, 0, 0);
  return light;
}

async function createScene(layout, isOn) {
  const scene = new THREE.Scene();
  const { width, height } = layout;
  const size = Math.max(width, height) / 860;

  const studio = await new RGBELoader().loadAsync("textures/studio.hdr");
  studio.mapping = THREE.EquirectangularReflectionMapping;
  scene.environment = studio;
  scene.environmentIntensity = 1.5;
  scene.environmentRotation.set(0.5, 2.2, 0);

  scene.add(
    createMachine(layout, await createMaterials(), isOn),
    createAreaLight(
      "#ffe6c6",
      34,
      [3.4 * size, 2 * size],
      [-3.2 * size, 6.4 * size, 6.2 * size],
    ),
    // Behind the camera, so flat brass has something to reflect.
    createAreaLight("#ffe6bc", 0.6, [14, 12], [0, 0, 16]),
  );
  scene.updateMatrixWorld(true);
  return scene;
}

/** Rolls off highlights and converts to sRGB, from 0 to 255. */
function toneMap(light) {
  const soft =
    light > 0.6 ? 0.6 + 0.4 * (1 - Math.exp((0.6 - light) / 0.4)) : light;
  const encoded =
    soft > 0.0031308 ? 1.055 * soft ** (1 / 2.4) - 0.055 : soft * 12.92;
  return encoded * 255;
}

function toPng(pixels, width, height) {
  const image = new ImageData(width, height);
  for (let i = 0; i < pixels.length; i++) {
    image.data[i] = i % 4 === 3 ? 255 : toneMap(pixels[i]);
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  ctx.putImageData(image, 0, 0);
  // WebGL counts rows from the bottom.
  ctx.globalCompositeOperation = "copy";
  ctx.scale(1, -1);
  ctx.drawImage(canvas, 0, -height);
  return canvas.toDataURL("image/png");
}

/** Called by render.ts. Returns a PNG that still has some noise. */
globalThis.renderTelegraph = async ({ layout: name, isOn, scale, samples }) => {
  const font = new FontFace("Courier Prime", "url(font.woff2)", {
    weight: "700",
  });
  document.fonts.add(await font.load());

  const layout = LAYOUTS[name];
  const width = Math.round(layout.width * scale);
  const height = Math.round(layout.height * scale);
  const renderer = new THREE.WebGLRenderer();
  renderer.setSize(width, height);

  const [right, top] = [layout.width / 200, layout.height / 200];
  const camera = new THREE.OrthographicCamera(
    -right,
    right,
    top,
    -top,
    0.1,
    40,
  );
  camera.position.z = 15;
  camera.updateMatrixWorld();

  const tracer = new WebGLPathTracer(renderer);
  // Small tiles keep the computer usable while this runs.
  tracer.tiles.set(2, 2);
  tracer.bounces = 7;
  tracer.transmissiveBounces = 8;
  tracer.filterGlossyFactor = 0.4;
  tracer.textureSize.set(2048, 2048);
  tracer.renderToCanvas = false;
  tracer.minSamples = 0;
  tracer.renderDelay = 0;
  tracer.setScene(await createScene(layout, isOn), camera);

  while (tracer.samples < samples) {
    tracer.renderSample();
    await new Promise((resolve) => setTimeout(resolve));
  }

  // Everything reads as black after this.
  if (renderer.getContext().isContextLost()) {
    throw new Error("The GPU stopped partway through. Try again.");
  }

  const pixels = new Float32Array(width * height * 4);
  renderer.readRenderTargetPixels(tracer.target, 0, 0, width, height, pixels);
  // Frees the GPU for the next image.
  renderer.forceContextLoss();
  return toPng(pixels, width, height);
};
