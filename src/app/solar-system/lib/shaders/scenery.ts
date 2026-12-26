import { ORBIT, OUTPUT } from "./chunks";

/** Draws the sky infinitely far away, whichever way the camera looks. */
export const SKY_VERTEX = /* glsl */ `
  varying vec3 vRay;

  void main() {
    vRay = position;
    vec4 view = viewMatrix * vec4(position, 0.0);
    gl_Position = (projectionMatrix * vec4(view.xyz, 1.0)).xyww;
  }
`;

export const SKY_FRAGMENT = /* glsl */ `
  uniform sampler2D map;
  varying vec3 vRay;

  void main() {
    vec3 ray = normalize(vRay);
    vec2 spot = vec2(atan(ray.z, ray.x) / 6.2831853 + 0.5, asin(ray.y) / 3.1415927 + 0.5);
    vec3 light = texture2D(map, spot).rgb;
    gl_FragColor = vec4(pow(light, vec3(1.35)) * 0.42, 1.0);
    ${OUTPUT}
  }
`;

export const STARS_VERTEX = /* glsl */ `
  uniform float pixels;
  /** How far a black hole bends starlight, in radians. 0 without one. */
  uniform float bend;
  attribute float magnitude;
  attribute float warmth;
  varying vec3 vColor;

  void main() {
    vec3 ray = position;
    if (bend > 0.0) {
      vec3 toHole = normalize(-cameraPosition);
      float apart = acos(clamp(dot(ray, toHole), -1.0, 1.0));
      float pushed = 0.5 * (apart + sqrt(apart * apart + 4.0 * bend * bend));
      vec3 side = normalize(ray - toHole * dot(ray, toHole) + 1e-6);
      ray = toHole * cos(pushed) + side * sin(pushed);
    }
    vec4 view = viewMatrix * vec4(ray, 0.0);
    gl_Position = (projectionMatrix * vec4(view.xyz, 1.0)).xyww;

    // Every 5 magnitudes are 100 times dimmer. The eye evens that out a bit.
    float light = pow(10.0, -0.26 * magnitude);
    gl_PointSize = pixels * clamp(1.5 + light * 1.7, 1.5, 6.0);
    vec3 tint = mix(vec3(0.62, 0.76, 1.0), vec3(1.0, 0.72, 0.42), smoothstep(-0.2, 1.7, warmth));
    vColor = mix(tint, vec3(1.0), 0.35) * min(1.0, 0.2 + light * 2.2);
  }
`;

export const DOT_FRAGMENT = /* glsl */ `
  varying vec3 vColor;

  void main() {
    float away = length(gl_PointCoord - 0.5) * 2.0;
    gl_FragColor = vec4(vColor * exp(-away * away * 3.5) * smoothstep(1.0, 0.8, away), 1.0);
    #include <colorspace_fragment>
  }
`;

/** A line around an orbit, always the same number of pixels wide. */
export const ORBIT_VERTEX = /* glsl */ `
  ${ORBIT}
  uniform vec2 screen;
  uniform float width;
  attribute float side;
  varying float vAngle;
  varying float vSide;
  varying vec3 vPlace;

  void main() {
    vAngle = position.x;
    vSide = side;
    vPlace = getPlace(position.x);
    vec4 here = projectionMatrix * viewMatrix * vec4(vPlace, 1.0);
    vec4 next = projectionMatrix * viewMatrix * vec4(getPlace(position.x + 0.01), 1.0);
    vec2 along = (next.xy * here.w - here.xy * next.w) * screen;
    along = normalize(along * sign(here.w * next.w) + 1e-9);
    here.xy += vec2(-along.y, along.x) * side * width / screen * here.w;
    gl_Position = here;
  }
`;

export const ORBIT_FRAGMENT = /* glsl */ `
  uniform vec3 color;
  uniform vec3 center;
  uniform float angle;
  uniform float radius;
  uniform float strength;
  uniform float pulse;
  varying float vAngle;
  varying float vSide;
  varying vec3 vPlace;

  void main() {
    // Brightest right behind the planet, like a trail.
    float behind = fract((angle - vAngle) / 6.2831853);
    float trail = 0.13 + 0.62 * pow(1.0 - behind, 3.0);
    float room = smoothstep(radius * 1.2, radius * 5.0, distance(vPlace, center));
    float edge = smoothstep(1.0, 0.35, abs(vSide));
    float light = (trail + pulse * 0.6) * room * edge * strength;
    gl_FragColor = vec4(mix(color, vec3(1.0), 0.2), light);
    #include <colorspace_fragment>
  }
`;

export const ZONE_VERTEX = /* glsl */ `
  varying vec2 vSpot;

  void main() {
    vSpot = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const ZONE_FRAGMENT = /* glsl */ `
  uniform float from;
  uniform float to;
  uniform float strength;
  varying vec2 vSpot;

  void main() {
    float across = (length(vSpot) - from) / (to - from);
    float glow = smoothstep(0.0, 0.3, across) * smoothstep(1.0, 0.7, across);
    gl_FragColor = vec4(vec3(0.2, 0.95, 0.55), glow * strength * 0.16);
    #include <colorspace_fragment>
  }
`;

/** Thousands of rocks that move on their own, from nothing but the time. */
export const BELT_VERTEX = /* glsl */ `
  uniform float turns;
  uniform float pixels;
  uniform vec3 shine;
  uniform float strength;
  attribute vec4 rock;
  varying vec3 vColor;

  void main() {
    float angle = 6.2831853 * (rock.x + turns / pow(rock.y / 30.0, 3.75));
    vec3 place = vec3(cos(angle) * rock.y, rock.z, -sin(angle) * rock.y);
    vec4 view = viewMatrix * vec4(place, 1.0);
    gl_Position = projectionMatrix * view;
    float size = rock.w * pixels * 70.0 / -view.z;
    gl_PointSize = clamp(size, 1.3 * pixels, 7.0 * pixels);
    vColor = shine * vec3(0.5, 0.43, 0.36) * clamp(size / pixels, 0.25, 1.0) * strength
      * smoothstep(3.0, 14.0, -view.z);
  }
`;

export const SPARK_VERTEX = /* glsl */ `
  uniform float pixels;
  attribute vec4 color;
  attribute float size;
  varying vec3 vColor;

  void main() {
    vec4 view = viewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * view;
    float width = size * pixels * 700.0 / -view.z;
    gl_PointSize = clamp(width, pixels * 1.5, pixels * 90.0);
    vColor = color.rgb * color.a;
  }
`;
