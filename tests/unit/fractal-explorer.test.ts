import { afterEach, describe, expect, it, vi } from "vitest";

import { Camera } from "../../src/app/fractal-explorer/lib/camera";
import {
  fromDecimal,
  fromNumber,
  toDecimal,
  toNumber,
} from "../../src/app/fractal-explorer/lib/fixed";
import { LANDMARKS } from "../../src/app/fractal-explorer/lib/landmarks";
import {
  readView,
  writeView,
} from "../../src/app/fractal-explorer/lib/location";
import {
  countSteps,
  createOrbit,
  createPlace,
  getDepth,
  getHeadStart,
} from "../../src/app/fractal-explorer/lib/orbit";
import { describeScale } from "../../src/app/fractal-explorer/lib/scale";
import { getNotes } from "../../src/app/fractal-explorer/lib/sound";
import {
  getDifference,
  getMaxSteps,
  getPixelSize,
  MANDELBROT_VIEW,
  MAX_ZOOM,
  shiftPlace,
  surveyView,
} from "../../src/app/fractal-explorer/lib/view";
import { seedRandom } from "./seeded-random";

const SIZE = { width: 1440, height: 900 };
const FRAME = 1 / 60;

// Close to the edge of the set, all the way down.
const DEEP = readView(
  "#-0.738757360487555157550771730305965562,0.138422360820661769466588806450715455,1e20",
)!;

const run = (camera: Camera, seconds: number) => {
  for (let time = 0; time < seconds; time += FRAME)
    camera.update(FRAME, SIZE, 1);
};

describe("fixed-point numbers", () => {
  it("keep every bit of a double, however small", () => {
    for (const value of [0, 1.5, -0.7436438870371587, 3e-31, -1e-20]) {
      expect(toNumber(fromNumber(value))).toBeCloseTo(value, 45);
    }
  });

  it("read back what they write", () => {
    const text = "-1.765005454612943793619036049409314602";
    expect(toDecimal(fromDecimal(text)!, 36)).toBe(text.slice(0, -1) + "1");
    expect(toDecimal(fromDecimal("0.05")! + 1n, 2)).toBe("0.05");
    expect(fromDecimal("1e5")).toBeNull();
    expect(fromDecimal("")).toBeNull();
  });
});

describe("countSteps", () => {
  it("matches exact arithmetic at depths where doubles fall apart", () => {
    const { center, zoom } = DEEP;
    const maxSteps = getMaxSteps(zoom, 1.2);
    const orbit = createOrbit(center, null, maxSteps);
    const pixel = getPixelSize(zoom, SIZE);
    const countExactly = (x: number, y: number) => {
      const place = shiftPlace(center, x * pixel, y * pixel);
      return Math.round(getDepth(place, null, maxSteps) * maxSteps);
    };

    let compared = 0;
    for (let x = -600; x <= 600; x += 300) {
      for (let y = -300; y <= 300; y += 150) {
        const exact = countExactly(x, y);
        // Some spots have detail finer than a pixel, and no single answer.
        if (countExactly(x + 0.01, y) !== exact) continue;
        const offset = { x: x * pixel, y: y * pixel };
        const steps = countSteps(orbit, offset, false, maxSteps);
        // Right between two steps, rounding can tip it over.
        expect(Math.abs(steps - exact)).toBeLessThanOrEqual(1);
        compared++;
      }
    }
    expect(compared).toBeGreaterThan(8);
  });

  it("follows Julia sets too", () => {
    const seed = createPlace(-0.8, 0.156);
    const orbit = createOrbit(createPlace(0.1, 0.2), seed, 500);
    const steps = countSteps(orbit, { x: 0.3, y: 0.1 }, true, 500);
    const exact = getDepth(createPlace(0.4, 0.3), seed, 500) * 500;
    expect(Math.abs(steps - exact)).toBeLessThanOrEqual(1);
  });
});

describe("getHeadStart", () => {
  it("predicts how differences grow, and skips more the deeper it is", () => {
    const { center } = DEEP;
    const orbit = createOrbit(center, null, 6000);
    const shallow = getHeadStart(orbit, 1e-6);
    const deep = getHeadStart(orbit, 1e-20);
    expect(deep.steps).toBeGreaterThan(shallow.steps);

    // It must leave a step to take, even when the path soon escapes.
    const escaping = createOrbit(createPlace(1, 1), null, 6000);
    const { steps } = getHeadStart(escaping, 1e-20);
    expect(steps).toBeLessThan(escaping.points.length / 2 - 1);

    // Follow a neighbor exactly for that many steps, then compare.
    const reach = 1e-20;
    const neighbor = createOrbit(shiftPlace(center, reach, 0), null, 6000);
    const last = 2 * deep.steps;
    expect(neighbor.points[last]).toBeCloseTo(orbit.points[last], 3);
    expect(Math.hypot(deep.growth.x, deep.growth.y) * reach).toBeLessThan(1e-4);
  });
});

describe("Camera", () => {
  afterEach(() => vi.restoreAllMocks());

  it("keeps the spot under the pointer still while zooming", () => {
    const camera = new Camera(DEEP);
    const anchor = { x: 400, y: -250 };
    const locate = () => {
      const pixel = getPixelSize(camera.view.zoom, SIZE);
      return shiftPlace(camera.view.center, anchor.x * pixel, anchor.y * pixel);
    };
    const before = locate();
    camera.zoomBy(50, anchor);
    run(camera, 2);

    expect(camera.view.zoom / DEEP.zoom).toBeCloseTo(50, 0);
    const { x, y } = getDifference(locate(), before);
    const pixel = getPixelSize(camera.view.zoom, SIZE);
    expect(Math.hypot(x, y) / pixel).toBeLessThan(0.01);
  });

  it("flies between two deep places", () => {
    const camera = new Camera(DEEP);
    const { view } = LANDMARKS.find(({ name }) => name === "Dark Suns")!;
    camera.flyTo(view.center, view.zoom);
    run(camera, 10);

    expect(camera.isFlying).toBe(false);
    expect(camera.view.zoom / view.zoom).toBeCloseTo(1, 1);
    const { x, y } = getDifference(camera.view.center, view.center);
    const pixel = getPixelSize(view.zoom, SIZE);
    expect(Math.hypot(x, y) / pixel).toBeLessThan(1);
  });

  it("dives to the bottom without getting lost in empty space", () => {
    seedRandom(3);
    const camera = new Camera(MANDELBROT_VIEW);
    camera.dive();
    // Far bigger steps than a screen takes, to get there sooner.
    for (let i = 0; i < 4000 && camera.isDiving; i++)
      camera.update(0.05, SIZE, 1);

    expect(camera.view.zoom).toBeGreaterThan(MAX_ZOOM / 10);
    const maxSteps = getMaxSteps(camera.view.zoom, 1.5);
    const orbit = createOrbit(camera.view.center, null, maxSteps);
    const steps = surveyView(camera.view, SIZE, orbit, maxSteps).map(
      (spot) => spot.steps,
    );
    expect(Math.max(...steps) - Math.min(...steps)).toBeGreaterThan(100);
  });

  it("finds its way out of the dark, and stops at the depth it was given", () => {
    const inside = { ...MANDELBROT_VIEW, zoom: 40 };
    inside.center = createPlace(-0.1, 0);
    const camera = new Camera(inside);
    camera.goToDepth(1000);
    run(camera, 12);
    expect(camera.isDiving).toBe(false);
    expect(camera.view.zoom / 1000).toBeCloseTo(1, 1);

    const maxSteps = getMaxSteps(1000, 1.5);
    const orbit = createOrbit(camera.view.center, null, maxSteps);
    const spots = surveyView(camera.view, SIZE, orbit, maxSteps);
    expect(spots.some(({ steps }) => steps < maxSteps)).toBe(true);
  });

  it("finds its way home from far outside", () => {
    const camera = new Camera({ ...MANDELBROT_VIEW, zoom: 0.5 });
    camera.move({ x: 9000, y: -4000 }, SIZE);
    camera.flyTo(MANDELBROT_VIEW.center, 1);
    run(camera, 8);
    expect(camera.isFlying).toBe(false);
    expect(camera.view.zoom).toBeCloseTo(1, 1);
  });

  it("backs out of empty space instead of diving into it", () => {
    const camera = new Camera({ ...MANDELBROT_VIEW, zoom: 1e6 });
    camera.move({ x: 1e8, y: 1e8 }, SIZE);
    camera.dive();
    run(camera, 1);
    expect(camera.view.zoom).toBeLessThan(1e6);
  });

  it("stops for the visitor", () => {
    const camera = new Camera(MANDELBROT_VIEW);
    camera.dive();
    run(camera, 0.5);
    camera.move({ x: 10, y: 0 }, SIZE);
    expect(camera.isDiving).toBe(false);
    expect(camera.isFlying).toBe(false);
  });
});

describe("links", () => {
  it("lead back to the same spot", () => {
    const link = writeView(DEEP);
    const { x, y } = getDifference(readView(link)!.center, DEEP.center);
    expect(Math.hypot(x, y)).toBeLessThan(getPixelSize(DEEP.zoom, SIZE) * 10);

    const julia = { ...MANDELBROT_VIEW, seed: createPlace(-0.8, 0.156) };
    const { seed } = readView(writeView(julia))!;
    expect(toNumber(seed!.y)).toBeCloseTo(0.156);
  });

  it("are ignored when they make no sense", () => {
    for (const hash of ["", "#", "#1,2", "#a,b,1", "#0,0,1e99", "#0,0,-1"]) {
      expect(readView(hash)).toBeNull();
    }
  });
});

it("compares the size of the set with things of that size", () => {
  expect(describeScale(1)).toBe("a dinner plate");
  expect(describeScale(1e9)).toBe("Jupiter");
  expect(describeScale(MAX_ZOOM)).toBe("the observable universe");
});

it("plays pentatonic notes that end where they began", () => {
  // C3 to A6, and G3 to G6.
  expect(getNotes("Neon")).toHaveLength(20);
  expect(getNotes("Neon").at(-1)).toBe(93);
  expect(getNotes("Solar").slice(0, 5)).toEqual([55, 57, 59, 62, 64]);
  expect(getNotes("Solar").at(-1)).toBe(91);
});
