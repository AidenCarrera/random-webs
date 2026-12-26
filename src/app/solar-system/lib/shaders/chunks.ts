/** Smooth 3D noise from about -1 to 1, and layers of it. */
export const NOISE = /* glsl */ `
  vec3 scatter(vec3 cell) {
    cell = vec3(
      dot(cell, vec3(127.1, 311.7, 74.7)),
      dot(cell, vec3(269.5, 183.3, 246.1)),
      dot(cell, vec3(113.5, 271.9, 124.6))
    );
    return fract(sin(cell) * 43758.5453) * 2.0 - 1.0;
  }

  float corner(vec3 cell, vec3 offset, vec3 inside) {
    return dot(scatter(cell + offset), inside - offset);
  }

  float noise(vec3 point) {
    vec3 cell = floor(point);
    vec3 inside = fract(point);
    vec3 blend = inside * inside * (3.0 - 2.0 * inside);
    const vec2 to = vec2(0.0, 1.0);
    return mix(
      mix(
        mix(corner(cell, to.xxx, inside), corner(cell, to.yxx, inside), blend.x),
        mix(corner(cell, to.xyx, inside), corner(cell, to.yyx, inside), blend.x),
        blend.y
      ),
      mix(
        mix(corner(cell, to.xxy, inside), corner(cell, to.yxy, inside), blend.x),
        mix(corner(cell, to.xyy, inside), corner(cell, to.yyy, inside), blend.x),
        blend.y
      ),
      blend.z
    );
  }

  float layers(vec3 point) {
    float total = 0.0;
    float strength = 0.5;
    for (int i = 0; i < 5; i++) {
      total += strength * noise(point);
      point = point * 2.03 + 11.0;
      strength *= 0.5;
    }
    return total;
  }
`;

/** Turns a color around the wheel while its brightness stays about the same. */
export const HUE = /* glsl */ `
  vec3 turnHue(vec3 color, float angle) {
    vec3 gray = vec3(0.57735);
    return max(
      vec3(0.0),
      color * cos(angle)
        + cross(gray, color) * sin(angle)
        + gray * dot(gray, color) * (1.0 - cos(angle))
    );
  }
`;

/** Follows an orbit around the star. Has to match \`place\` in world.ts. */
export const ORBIT = /* glsl */ `
  uniform float reach;
  uniform float stretch;
  uniform float tilt;
  uniform float facing;

  vec3 getPlace(float angle) {
    float anomaly = angle - facing;
    float ellipse = (1.0 - stretch * stretch) / (1.0 + stretch * cos(anomaly));
    vec3 place = reach * pow(ellipse, 0.4) * vec3(
      cos(anomaly),
      sin(anomaly) * sin(tilt),
      -sin(anomaly) * cos(tilt)
    );
    return vec3(
      place.x * cos(facing) + place.z * sin(facing),
      place.y,
      place.z * cos(facing) - place.x * sin(facing)
    );
  }
`;

export const OUTPUT = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;

/** Passes on where each point is in the world. */
export const SPHERE_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vLocal;
  varying vec3 vNormal;
  varying vec3 vPosition;

  void main() {
    vUv = uv;
    vLocal = position;
    vNormal = normalize(mat3(modelMatrix) * normal);
    vPosition = (modelMatrix * vec4(position, 1.0)).xyz;
    gl_Position = projectionMatrix * viewMatrix * vec4(vPosition, 1.0);
  }
`;
