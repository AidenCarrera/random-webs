import { DoubleSide, MeshStandardMaterial, ShaderChunk } from "three";

import { AIR_SHADER, type Air } from "./air";

type Shader = Parameters<MeshStandardMaterial["onBeforeCompile"]>[0];

/** Adds the shared light and weather to one of three's own shaders. */
export function addAir(shader: Shader, air: Air) {
  Object.assign(shader.uniforms, air);
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nvarying vec3 vWorld;")
    .replace(
      "#include <project_vertex>",
      /* glsl */ `#include <project_vertex>
      vec4 world = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        world = instanceMatrix * world;
      #endif
      vWorld = (modelMatrix * world).xyz;`,
    );
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", `#include <common>\n${AIR_SHADER}`)
    .replace(
      "#include <lights_fragment_begin>",
      ShaderChunk.lights_fragment_begin.replace(
        "getDirectionalLightInfo( directionalLight, directLight );",
        `getDirectionalLightInfo( directionalLight, directLight );
        directLight.color *= getSunlight(vWorld);`,
      ),
    );
}

/** Everything that stands in the garden is made of this. */
export function createItemMaterial(air: Air, { isAnimal = false } = {}) {
  const material = new MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.82,
    side: DoubleSide,
  });
  // Animals shake off the snow.
  if (isAnimal) material.defines = { ...material.defines, IS_ANIMAL: "" };

  material.onBeforeCompile = (shader) => {
    addAir(shader, air);
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        /* glsl */ `#include <common>
        uniform float uTime;
        // How much it sways, flaps, swims, and glows.
        attribute vec4 motion;
        varying float vGlow;`,
      )
      .replace(
        "#include <begin_vertex>",
        /* glsl */ `#include <begin_vertex>
        vec2 spot = vec2(0.0);
        #ifdef USE_INSTANCING
          spot = instanceMatrix[3].xz;
        #endif
        float gust = 0.6 + 0.4 * sin(uTime * 0.31 + dot(spot, vec2(0.2, 0.13)));
        transformed.x += motion.x * gust * (sin(uTime * 1.3 + dot(spot, vec2(0.6, 0.4)) + position.y * 0.9)
          + 0.4 * sin(uTime * 3.1 + position.x * 5.0 + position.z * 4.0));
        transformed.z += motion.x * gust * 0.5 * sin(uTime * 1.7 + position.x * 3.0 + spot.x);
        float flap = motion.y * (0.35 + 0.75 * sin(uTime * 11.0 + spot.x * 9.0));
        transformed.y += abs(transformed.x) * sin(flap);
        transformed.x *= mix(1.0, cos(flap), step(0.001, abs(motion.y)));
        transformed.x += motion.z * sin(uTime * 4.0 + position.z * 7.0 + spot.x * 5.0);
        vGlow = motion.w;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vGlow;")
      // Leaves have the normals of the whole crown, which must stay as they are.
      .replace(
        "#include <normal_fragment_begin>",
        ShaderChunk.normal_fragment_begin.replace(
          "normal *= faceDirection;",
          "",
        ),
      )
      .replace(
        "#include <emissivemap_fragment>",
        /* glsl */ `
        vec3 up = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
        vec2 grainSpot = (vWorld.xz + vWorld.y * vec2(0.73, 0.61)) * 19.0;
        float grain = softNoise(grainSpot) * 0.6 + softNoise(grainSpot * 3.7) * 0.4;
        diffuseColor.rgb *= 0.84 + 0.32 * grain;
        diffuseColor.rgb *= mix(0.62, 1.0, smoothstep(-0.02, 0.35, vWorld.y));
        diffuseColor.rgb *= 1.0 - 0.18 * uRain;

        float snow = smoothstep(0.35, 0.75, up.y + (grain - 0.5) * 0.5) * uSnow * (1.0 - vGlow);
        #ifndef IS_ANIMAL
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.93, 0.97), snow);
        #endif

        float lampLight = texture2D(uHalo, toField(vWorld.xz)).g * uLamps;
        totalEmissiveRadiance += diffuseColor.rgb * LAMP_COLOR * lampLight * 1.1
          * smoothstep(3.0, 0.2, vWorld.y);
        totalEmissiveRadiance += diffuseColor.rgb * vGlow * mix(0.12, 3.2, uLamps) * vec3(1.0, 0.66, 0.34);`,
      );
  };
  return material;
}
