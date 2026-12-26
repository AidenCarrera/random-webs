import { HUE, NOISE, OUTPUT } from "./chunks";

/** The star is always at the center of the scene, so light comes from there. */
export const PLANET_FRAGMENT = /* glsl */ `
  uniform sampler2D map;
  uniform sampler2D cloudMap;
  uniform sampler2D cityMap;
  uniform sampler2D ringMap;
  uniform vec3 shine;
  uniform vec3 airColor;
  uniform vec3 center;
  uniform vec3 axis;
  uniform vec2 rings;
  uniform vec4 scars[4];
  uniform float radius;
  uniform float hue;
  uniform float air;
  uniform float relief;
  uniform float clouds;
  uniform float cloudDrift;
  uniform float sea;
  uniform float lava;
  uniform float cities;
  /** Light from nowhere, so the night side shows from far away. */
  uniform float fill;

  varying vec2 vUv;
  varying vec3 vLocal;
  varying vec3 vNormal;
  varying vec3 vPosition;

  ${HUE}

  float getHeight(vec2 spot) {
    return dot(texture2D(map, spot).rgb, vec3(0.33));
  }

  /** Leans the surface by how fast its brightness changes. */
  vec3 addRelief(vec3 normal) {
    float height = getHeight(vUv);
    vec2 slope = vec2(
      getHeight(vUv + dFdx(vUv)) - height,
      getHeight(vUv + dFdy(vUv)) - height
    ) * relief * radius * 0.05;
    vec3 across = dFdx(vPosition);
    vec3 down = dFdy(vPosition);
    vec3 a = cross(down, normal);
    vec3 b = cross(normal, across);
    float area = dot(across, a);
    vec3 lean = sign(area) * (slope.x * a + slope.y * b);
    return normalize(abs(area) * normal - lean);
  }

  float getRingShade(vec3 toStar) {
    if (rings.y == 0.0) return 1.0;
    float away = dot(axis, center - vPosition) / dot(axis, toStar);
    if (away < 0.0) return 1.0;
    float spot = length(vPosition + toStar * away - center) / radius;
    float across = (spot - rings.x) / (rings.y - rings.x);
    if (across < 0.0 || across > 1.0) return 1.0;
    return 1.0 - 0.8 * texture2D(ringMap, vec2(across, 0.5)).a;
  }

  void main() {
    vec3 normal = normalize(vNormal);
    vec3 toStar = normalize(-vPosition);
    vec3 toCamera = normalize(cameraPosition - vPosition);
    float height = dot(normal, toStar);
    vec3 bumpy = relief > 0.0 ? addRelief(normal) : normal;

    // Air carries light a little past the edge of the day.
    float wrap = air * 0.18;
    float day = max(0.0, (dot(bumpy, toStar) + wrap) / (1.0 + wrap));
    day *= smoothstep(-wrap - 0.02, 0.12, height);

    vec3 ground = texture2D(map, vUv).rgb;
    float water = sea * smoothstep(0.0, 0.08, ground.b - ground.r);
    float heat = lava * smoothstep(0.12, 0.5, ground.r - ground.b);

    vec2 cloudSpot = vUv + vec2(cloudDrift, 0.0);
    float cloud = clouds * texture2D(cloudMap, cloudSpot).r;
    float shadow = clouds * texture2D(cloudMap, cloudSpot + vec2(0.003, 0.002)).r;
    vec3 color = turnHue(ground, hue) * (1.0 - 0.5 * shadow);
    color = mix(color, vec3(0.95), cloud);

    vec3 halfway = normalize(toStar + toCamera);
    float glint = pow(max(0.0, dot(normal, halfway)), 160.0) * water * (1.0 - cloud);
    vec3 light = shine * (day * getRingShade(toStar) * 2.6 + fill);
    color = color * light + glint * light * 0.35;

    float night = 1.0 - smoothstep(-0.12, 0.08, height);
    vec3 lamps = texture2D(cityMap, vUv).rgb;
    color += cities * night * lamps * vec3(1.9, 1.35, 0.8) * (1.0 - cloud * 0.8);
    color += turnHue(ground, hue) * heat * 2.1;

    // Looking along the edge goes through more air.
    float edge = pow(1.0 - max(0.0, dot(normal, toCamera)), 2.6);
    float dusk = smoothstep(-0.25, 0.45, height);
    color += airColor * edge * dusk * air * 0.9;

    for (int i = 0; i < 4; i++) {
      float away = distance(vLocal, scars[i].xyz);
      float glow = scars[i].w * smoothstep(0.42, 0.0, away);
      color += vec3(3.2, 0.9, 0.16) * glow * glow;
    }

    gl_FragColor = vec4(color, 1.0);
    ${OUTPUT}
  }
`;

/** The thin glow of air around a planet, seen from outside. */
export const AIR_FRAGMENT = /* glsl */ `
  uniform vec3 airColor;
  uniform vec3 center;
  uniform float radius;
  uniform float air;

  varying vec3 vPosition;

  void main() {
    vec3 ray = normalize(vPosition - cameraPosition);
    vec3 closest = cameraPosition + ray * dot(center - cameraPosition, ray);
    vec3 outward = closest - center;
    float height = length(outward) / radius - 1.0;
    float day = smoothstep(-0.35, 0.7, dot(normalize(outward), normalize(-center)));
    float glow = exp(-max(0.0, height) * 26.0) * smoothstep(0.2, 0.1, height);
    gl_FragColor = vec4(airColor, glow * day * air * 0.8);
    ${OUTPUT}
  }
`;

export const RING_FRAGMENT = /* glsl */ `
  uniform sampler2D ringMap;
  uniform vec3 shine;
  uniform vec3 center;
  uniform vec2 rings;
  uniform float radius;
  uniform float hue;

  varying vec3 vPosition;

  ${HUE}

  void main() {
    vec3 outward = vPosition - center;
    float across = (length(outward) / radius - rings.x) / (rings.y - rings.x);
    vec4 dust = texture2D(ringMap, vec2(across, 0.5));
    vec3 toStar = normalize(-center);
    float along = dot(outward, toStar);
    float away = length(outward - toStar * along) / radius;
    float light = along > 0.0 ? 1.0 : smoothstep(0.96, 1.04, away);
    vec3 color = turnHue(dust.rgb, hue) * shine * (0.03 + 2.6 * light);
    gl_FragColor = vec4(color, dust.a);
    ${OUTPUT}
  }
`;

/** Paints an invented world onto a flat map, once. */
export const PAINT_FRAGMENT = /* glsl */ `
  uniform float painter;
  uniform float seed;

  varying vec2 vUv;

  ${NOISE}

  vec3 offset;

  float grain(vec3 point) {
    return layers(point + offset);
  }

  float ridge(vec3 point) {
    return 1.0 - abs(grain(point)) * 2.4;
  }

  vec3 paintOcean(vec3 p, float chance) {
    float shape = grain(p * 1.3 + grain(p * 2.6) * 0.7);
    float land = shape + mix(-0.12, 0.05, chance);
    float detail = grain(p * 7.0);
    vec3 water = mix(vec3(0.004, 0.02, 0.09), vec3(0.01, 0.13, 0.22), smoothstep(-0.22, 0.0, land));
    vec3 ground = mix(vec3(0.03, 0.1, 0.02), vec3(0.3, 0.2, 0.09), smoothstep(-0.1, 0.2, detail + land * 0.5));
    ground = mix(ground, vec3(0.32, 0.28, 0.25), smoothstep(0.18, 0.34, land + detail * 0.2));
    vec3 color = mix(water, ground, smoothstep(0.0, 0.012, land + detail * 0.04));
    float ice = smoothstep(0.76, 0.82, abs(p.y) + detail * 0.22);
    return mix(color, vec3(0.8, 0.88, 0.95), ice);
  }

  vec3 paintGas(vec3 p, float chance) {
    vec3 storm = normalize(scatter(vec3(seed, 3.0, 5.0)) * vec3(1.0, 0.4, 1.0));
    float eye = length((p - storm) * vec3(1.0, 2.1, 1.0));
    float swirl = grain(p * vec3(2.0, 5.0, 2.0));
    swirl += 0.45 * grain(p * vec3(6.0, 15.0, 6.0) + swirl * 2.0);
    float height = p.y + swirl * 0.05 + 0.05 * exp(-eye * eye * 30.0) * sin(eye * 40.0);

    // Uneven stripes, from wide belts down to thin threads.
    float belts = noise(vec3(seed, height * mix(3.5, 7.0, chance), 0.0));
    float threads = grain(vec3(3.0, height * 17.0, seed));
    float tone = 0.44 + belts * 1.1 + threads * 0.5 + swirl * 0.3;

    vec3 dark = mix(vec3(0.26, 0.08, 0.04), vec3(0.2, 0.09, 0.13), chance);
    vec3 middle = mix(vec3(0.7, 0.36, 0.17), vec3(0.62, 0.42, 0.4), chance);
    vec3 pale = vec3(0.93, 0.82, 0.66);
    vec3 color = mix(dark, middle, smoothstep(0.05, 0.45, tone));
    color = mix(color, pale, smoothstep(0.42, 0.85, tone));
    color = mix(color, middle * vec3(1.05, 0.6, 0.45), 0.8 * smoothstep(0.17, 0.08, eye));
    return color * mix(1.0, 0.5, smoothstep(0.55, 1.0, abs(p.y)));
  }

  vec3 paintLava(vec3 p, float chance) {
    float rough = grain(p * 6.0);
    vec3 rock = mix(vec3(0.012, 0.009, 0.011), vec3(0.075, 0.05, 0.045), smoothstep(-0.25, 0.3, rough));
    float crack = pow(max(0.0, ridge(p * mix(1.3, 2.3, chance) + rough * 0.25)), 9.0);
    float lake = smoothstep(0.17, 0.3, grain(p * 1.7 + 20.0));
    float heat = clamp(crack + lake * (0.75 + rough), 0.0, 1.0);
    vec3 fire = mix(vec3(0.6, 0.035, 0.004), vec3(1.0, 0.42, 0.05), heat);
    return mix(rock, fire, smoothstep(0.2, 0.65, heat));
  }

  vec3 paintIce(vec3 p, float chance) {
    float cloudy = grain(p * 2.0);
    float rough = grain(p * 9.0);
    vec3 color = mix(vec3(0.35, 0.52, 0.68), vec3(0.86, 0.92, 0.96), smoothstep(-0.25, 0.2, cloudy + rough * 0.4));
    vec3 bent = p + cloudy * 0.35;
    float crack = pow(max(0.0, ridge(bent * 1.6)), 14.0) + 0.7 * pow(max(0.0, ridge(bent.zxy * 2.9 + 4.0)), 16.0);
    return mix(color, mix(vec3(0.16, 0.3, 0.42), vec3(0.34, 0.15, 0.09), chance), min(0.85, crack));
  }

  vec3 paintDune(vec3 p, float chance) {
    float warp = grain(p * 2.2);
    float dunes = sin((p.y * 34.0 + p.x * 9.0) + warp * 22.0);
    float plains = smoothstep(-0.2, 0.25, warp);
    vec3 color = mix(vec3(0.42, 0.16, 0.06), vec3(0.82, 0.5, 0.22), plains);
    color *= 0.9 + 0.16 * dunes * plains;
    float rock = pow(max(0.0, ridge(p * mix(1.6, 2.6, chance) + warp)), 5.0);
    color = mix(color, vec3(0.16, 0.07, 0.045), rock * 0.75);
    return color + grain(p * 12.0) * 0.08;
  }

  void main() {
    // The same way around as a SphereGeometry.
    float around = vUv.x * 6.2831853;
    float down = (1.0 - vUv.y) * 3.1415927;
    vec3 ball = vec3(-cos(around) * sin(down), cos(down), sin(around) * sin(down));
    float chance = fract(sin(seed * 12.9898) * 43758.5453);
    offset = scatter(vec3(seed)) * 9.0;

    vec3 color;
    if (painter == 0.0) color = paintOcean(ball, chance);
    else if (painter == 1.0) color = paintGas(ball, chance);
    else if (painter == 2.0) color = paintLava(ball, chance);
    else if (painter == 3.0) color = paintIce(ball, chance);
    else color = paintDune(ball, chance);
    gl_FragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
  }
`;
