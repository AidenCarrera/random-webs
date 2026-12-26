import { NOISE, OUTPUT } from "./chunks";

export const SUN_FRAGMENT = /* glsl */ `
  uniform vec3 colors[3];
  uniform float time;

  varying vec3 vLocal;
  varying vec3 vNormal;
  varying vec3 vPosition;

  ${NOISE}

  void main() {
    vec3 toCamera = normalize(cameraPosition - vPosition);
    float facing = max(0.0, dot(normalize(vNormal), toCamera));

    float flow = layers(vLocal * 2.4 + vec3(0.0, time * 0.03, 0.0));
    float cells = layers(vLocal * 7.0 + flow * 2.5 + time * 0.06);
    float spots = smoothstep(0.24, 0.4, layers(vLocal * 1.8 - 7.0 + time * 0.01));
    float grains = noise(vLocal * 34.0 + cells * 3.0 + time * 0.2);
    float heat = 0.4 + flow * 0.55 + cells * 0.75 + grains * 0.12 - spots * 0.5;

    vec3 color = mix(colors[0], colors[1], smoothstep(0.0, 0.55, heat));
    color = mix(color, colors[2], smoothstep(0.55, 1.15, heat));
    // The edge is dimmer, with a hot rim where the flames start.
    color *= mix(0.55, 1.25, pow(facing, 0.6));
    color += colors[1] * pow(1.0 - facing, 4.0) * 0.9;
    gl_FragColor = vec4(color * 1.35, 1.0);
    ${OUTPUT}
  }
`;

/** A square that always faces the camera, measured in star sizes. */
export const FLARE_VERTEX = /* glsl */ `
  uniform float size;
  varying vec2 vSpot;
  varying vec3 vPosition;

  void main() {
    vSpot = position.xy * size;
    vec4 view = viewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    view.xy += position.xy * size * length(modelMatrix[0].xyz);
    vPosition = (inverse(viewMatrix) * view).xyz;
    gl_Position = projectionMatrix * view;
  }
`;

export const CORONA_FRAGMENT = /* glsl */ `
  uniform vec3 colors[3];
  uniform float size;
  uniform float time;
  uniform float burst;

  varying vec2 vSpot;

  ${NOISE}

  void main() {
    float away = length(vSpot);
    vec2 direction = vSpot / away;
    float height = max(0.0, away - 0.98);
    float flames = layers(vec3(direction * 2.2, height * 0.7 - time * 0.05));
    float wisps = layers(vec3(direction * 7.0, height * 1.5 - time * 0.09));
    float glow = exp(-height * (5.5 - 5.0 * flames)) * 0.75;
    glow += exp(-height * 1.5) * (0.24 + wisps * 0.16 + flames * 0.18);
    glow *= 1.0 + burst * 1.5;
    glow *= smoothstep(size, size * 0.35, away);
    vec3 color = mix(colors[1], colors[2], exp(-height * 7.0));
    gl_FragColor = vec4(color * glow, 1.0);
    ${OUTPUT}
  }
`;

/**
 * Bends light around a black hole by following each ray in small steps.
 * Lengths are in units of the hole's radius.
 */
export const HOLE_FRAGMENT = /* glsl */ `
  uniform sampler2D sky;
  uniform float size;
  uniform float radius;
  uniform float time;

  varying vec3 vPosition;

  ${NOISE}

  vec3 getSky(vec3 ray) {
    vec2 spot = vec2(atan(ray.z, ray.x) / 6.2831853 + 0.5, asin(clamp(ray.y, -1.0, 1.0)) / 3.1415927 + 0.5);
    return texture2D(sky, spot).rgb * 0.45;
  }

  /** Hot gas circling the hole. It's brighter on the side that comes closer. */
  vec4 getDisc(vec3 spot, vec3 ray) {
    float away = length(spot.xz);
    float angle = atan(spot.z, spot.x) + time * 0.35 + 5.0 / away;
    float streaks = layers(vec3(cos(angle) * 1.6, sin(angle) * 1.6, away * 3.2));
    float inner = smoothstep(2.5, 3.1, away);
    float outer = smoothstep(7.2, 3.6, away);
    float density = inner * outer * clamp(0.75 + streaks * 1.7, 0.0, 1.0);
    vec3 motion = vec3(spot.z, 0.0, -spot.x) / away;
    float speed = 1.0 - 0.55 * dot(motion, ray);
    vec3 color = mix(vec3(1.0, 0.27, 0.05), vec3(1.0, 0.82, 0.56), smoothstep(6.4, 2.6, away));
    return vec4(color * speed * speed * speed * mix(0.7, 3.4, inner * outer), density);
  }

  void main() {
    vec3 eye = cameraPosition / radius;
    vec3 ray = normalize(vPosition - cameraPosition);
    float along = dot(eye, ray);
    float closest = sqrt(max(0.0, dot(eye, eye) - along * along));
    vec3 spot = eye + ray * max(0.0, -along - sqrt(max(0.0, size * size - closest * closest)));
    vec3 swirl = cross(spot, ray);
    float pull = dot(swirl, swirl);

    vec3 light = vec3(0.0);
    float clear = 1.0;
    for (int i = 0; i < 130; i++) {
      float away = length(spot);
      if (away < 1.0) {
        clear = 0.0;
        break;
      }
      if (away > size + 0.01 && dot(spot, ray) > 0.0) break;
      float stride = 0.06 * away;
      vec3 next = spot + ray * stride;
      if (spot.y * next.y < 0.0) {
        vec4 disc = getDisc(mix(spot, next, spot.y / (spot.y - next.y)), ray);
        light += clear * disc.a * disc.rgb;
        clear *= 1.0 - disc.a;
      }
      ray += -1.5 * pull * spot / pow(away, 5.0) * stride;
      spot = next;
    }
    light += clear * getSky(normalize(ray));
    gl_FragColor = vec4(light, smoothstep(size, size * 0.72, closest));
    ${OUTPUT}
  }
`;
