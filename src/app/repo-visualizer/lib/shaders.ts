/** From the tree's units to pixels, and on to where that is on screen. */
const VIEW = /* glsl */ `
  uniform vec2 uViewport;
  uniform vec2 uMiddle;
  uniform float uScale;
  uniform float uMinWidth;
  vec4 project(vec2 point) {
    return vec4((point - uMiddle) * uScale * 2.0 / uViewport, 0.0, 1.0);
  }
`;

/** Curved, tapered lines with soft edges. */
export const STRAND_VERTEX = /* glsl */ `
  attribute vec2 start;
  attribute vec2 bend;
  attribute vec2 end;
  attribute vec2 widths;
  attribute vec4 startColor;
  attribute vec4 endColor;
  varying vec4 vColor;
  varying float vSide;
  ${VIEW}

  void main() {
    float t = position.x;
    vec2 point = mix(mix(start, bend, t), mix(bend, end, t), t);
    // Exact, so curves that continue each other meet without a crack.
    vec2 tangent = mix(bend - start, end - bend, t);
    if (dot(tangent, tangent) < 0.0001) tangent = end - start;
    vec2 direction = tangent / max(length(tangent), 0.0001);

    float width = mix(widths.x, widths.y, t) * uScale;
    // Thinner than a pixel turns into fainter instead.
    float shown = max(width, uMinWidth);
    vColor = mix(startColor, endColor, t);
    vColor.a *= min(1.0, width / shown);
    vSide = position.y;

    vec2 normal = vec2(-direction.y, direction.x);
    gl_Position = project(point);
    gl_Position.xy += normal * position.y * (shown + 1.0) / uViewport;
  }
`;

export const STRAND_FRAGMENT = /* glsl */ `
  varying vec4 vColor;
  varying float vSide;
  void main() {
    float edge = 1.0 - vSide * vSide;
    gl_FragColor = vec4(vColor.rgb * vColor.a * edge, vColor.a * edge);
  }
`;

/** Discs, glows, rings, and folders. */
export const DOT_VERTEX = /* glsl */ `
  uniform float uMaxSize;
  attribute vec4 color;
  attribute float size;
  attribute float look;
  varying vec4 vColor;
  varying float vLook;
  varying float vSoftness;
  ${VIEW}

  void main() {
    float natural = size * 2.0 * uScale;
    float width = max(natural, uMinWidth);
    float shown = min(width + 1.0, uMaxSize);
    vColor = color;
    vColor.a *= min(1.0, natural / width);
    vLook = look;
    vSoftness = min(1.0, 1.5 / shown);
    gl_Position = project(position.xy);
    gl_PointSize = shown;
  }
`;

export const DOT_FRAGMENT = /* glsl */ `
  varying vec4 vColor;
  varying float vLook;
  varying float vSoftness;

  float getBox(vec2 point, vec2 size, float corner) {
    vec2 outside = abs(point) - size + corner;
    return length(max(outside, 0.0)) + min(max(outside.x, outside.y), 0.0) - corner;
  }
  float fill(float edge) {
    return 1.0 - smoothstep(-vSoftness, vSoftness, edge);
  }

  void main() {
    vec2 point = gl_PointCoord * 2.0 - 1.0;
    if (vLook > 2.5) {
      float tab = getBox(point - vec2(-0.35, -0.4), vec2(0.35, 0.2), 0.1);
      float back = getBox(point - vec2(0.0, 0.04), vec2(0.7, 0.48), 0.12);
      float front = getBox(point - vec2(0.0, 0.14), vec2(0.7, 0.38), 0.12);
      float edge = min(tab, back);
      // The dark rim keeps it apart from the branches that meet here.
      float rim = fill(edge - 0.05 - vSoftness * 1.5);
      vec3 paint = vColor.rgb * mix(0.45, 1.0, fill(front));
      gl_FragColor = vec4(mix(vec3(0.004, 0.007, 0.018), paint, fill(edge)) * rim, rim) * vColor.a;
      return;
    }

    float radius = length(point);
    if (radius > 1.0) discard;
    float cover = 1.0 - smoothstep(1.0 - 2.0 * vSoftness, 1.0, radius);
    if (vLook > 1.5) {
      float rim = 3.0 * vSoftness;
      cover = smoothstep(1.0 - 2.0 * rim, 1.0 - rim, radius) * (1.0 - smoothstep(1.0 - rim, 1.0, radius));
    } else if (vLook > 0.5) {
      float falloff = 1.0 - radius;
      cover = falloff * falloff * falloff;
    }
    gl_FragColor = vec4(vColor.rgb * vColor.a * cover, vColor.a * cover);
  }
`;

/** The night behind everything. */
export const SKY_VERTEX = /* glsl */ `
  varying vec2 vPoint;
  void main() {
    vPoint = position.xy;
    gl_Position = vec4(position.xy, 1.0, 1.0);
  }
`;

export const SKY_FRAGMENT = /* glsl */ `
  uniform vec3 uInner;
  uniform vec3 uOuter;
  varying vec2 vPoint;
  void main() {
    float distance = length(vPoint * vec2(0.75, 0.85) - vec2(0.0, 0.08));
    gl_FragColor = vec4(mix(uInner, uOuter, smoothstep(0.0, 1.25, distance)), 1.0);
  }
`;

/** Rolls off the brightest light and hides banding in the dark. */
export const FINISH_FRAGMENT = /* glsl */ `
  uniform sampler2D tDiffuse;
  varying vec2 vUv;

  float getNoise(vec2 point) {
    return fract(52.9829189 * fract(dot(point, vec2(0.06711056, 0.00583715))));
  }

  void main() {
    vec3 light = texture2D(tDiffuse, vUv).rgb;
    vec3 over = max(light - 0.7, 0.0);
    light = min(light, 0.7) + 0.3 * (1.0 - exp(-over / 0.3));
    gl_FragColor = sRGBTransferOETF(vec4(light, 1.0));
    gl_FragColor.rgb += (getNoise(gl_FragCoord.xy) - 0.5) / 255.0;
  }
`;

export const FINISH_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 1.0, 1.0);
  }
`;
