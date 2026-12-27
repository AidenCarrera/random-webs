import * as THREE from "three";

const loader = new THREE.TextureLoader();

async function loadTexture(name, repeat = 1) {
  const texture = await loader.loadAsync(`textures/${name}.webp`);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.setScalar(repeat);
  if (name.endsWith("-color")) texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

const create = (options) => new THREE.MeshPhysicalMaterial(options);

export async function createMaterials() {
  const scratches = await loadTexture("metal-roughness", 0.6);
  const brass = {
    metalness: 1,
    roughnessMap: scratches,
    side: THREE.DoubleSide,
  };
  // The light sits inside the bulb, so these would cast huge shadows.
  const insideBulb = (options) =>
    Object.assign(create(options), { castShadow: false });
  const bakelite = { roughness: 0.4, clearcoat: 0.8, clearcoatRoughness: 0.18 };

  return {
    wood: create({
      map: await loadTexture("wood-color"),
      roughnessMap: await loadTexture("wood-roughness"),
      normalMap: await loadTexture("wood-normal"),
      color: "#ffe2c4",
      roughness: 0.75,
      clearcoat: 0.35,
      clearcoatRoughness: 0.3,
    }),
    leather: create({
      map: await loadTexture("leather-color", 0.5),
      roughnessMap: await loadTexture("leather-roughness", 0.5),
      normalMap: await loadTexture("leather-normal", 0.5),
      color: "#c49a80",
    }),
    paper: create({
      map: await loadTexture("paper-color", 0.32),
      color: "#ffe9c2",
      roughness: 0.95,
    }),
    paintedMetal: create({
      color: "#19120e",
      roughness: 0.6,
      normalMap: await loadTexture("leather-normal", 1.6),
      normalScale: new THREE.Vector2(0.3, 0.3),
    }),
    brass: create({ ...brass, color: "#d6a24f" }),
    darkBrass: create({ ...brass, color: "#a87a3c" }),
    blackPlastic: create({
      color: "#0d0b0a",
      roughness: 0.35,
      clearcoat: 0.6,
      clearcoatRoughness: 0.15,
      side: THREE.DoubleSide,
    }),
    screen: create({
      color: "#080504",
      roughness: 0.5,
      specularIntensity: 0.35,
    }),
    bakelite: create({ ...bakelite, color: "#8f5522" }),
    darkBakelite: create({ ...bakelite, color: "#4a2e1f" }),
    glass: create({
      color: "#fff3e0",
      transmission: 1,
      roughness: 0.02,
      side: THREE.DoubleSide,
    }),
    frostedGlass: insideBulb({
      color: "#d8cdbb",
      transmission: 0.7,
      roughness: 0.2,
    }),
    wire: insideBulb({ color: "#8b8378", metalness: 1, roughness: 0.4 }),
    coldFilament: insideBulb({
      color: "#5a3a22",
      metalness: 0.8,
      roughness: 0.5,
    }),
    hotFilament: insideBulb({
      color: "#000",
      emissive: "#ff9a3a",
      emissiveIntensity: 60,
    }),
  };
}
