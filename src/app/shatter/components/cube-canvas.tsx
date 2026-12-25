import { useEffect, useEffectEvent, useRef } from "react";

import { isTypingTarget } from "@/lib/keyboard";

import { Chimes } from "../lib/chimes";
import { Stage, type StageState } from "../lib/stage";

const MAX_FRAME_SECONDS = 1 / 30;
const RIGHT_BUTTON = 2;
/** Moving this far turns a press into a sweep. */
const DRAG_PIXELS = 8;
const RADIANS_PER_PIXEL = 0.006;
const SWEEP_STRENGTH = 1.4;

/** Turn and tilt for each key, by where it is on the keyboard. */
const STEERING_KEYS: Record<string, [number, number]> = {
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
  KeyW: [0, 1],
  ArrowUp: [0, 1],
  KeyS: [0, -1],
  ArrowDown: [0, -1],
};

type Point = { x: number; y: number; time: number };

const toPoint = (event: React.PointerEvent): Point => ({
  x: event.clientX,
  y: event.clientY,
  time: event.timeStamp,
});

const getDistance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

const preventMenu = (event: Event) => event.preventDefault();

type CubeCanvasProps = Omit<StageState, "steering"> & {
  isMuted: boolean;
  onError: () => void;
};

export function CubeCanvas({ isMuted, onError, ...state }: CubeCanvasProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Stage>(null);
  const chimesRef = useRef<Chimes>(null);
  /** Where the mouse and any fingers last were. */
  const pointersRef = useRef(new Map<number, Point>());
  const pressRef = useRef<Point>(null);
  const keysRef = useRef(new Set<string>());

  const handleError = useEffectEvent(onError);

  const advance = useEffectEvent((stage: Stage, seconds: number) => {
    const steering = { turn: 0, tilt: 0 };
    for (const key of keysRef.current) {
      steering.turn += STEERING_KEYS[key][0];
      steering.tilt += STEERING_KEYS[key][1];
    }
    // Two keys for the same way don't turn it twice as fast.
    steering.turn = Math.sign(steering.turn);
    steering.tilt = Math.sign(steering.tilt);
    const swept = stage.update(seconds, { ...state, steering });
    const { landings } = stage.cubes;
    stage.cubes.landings = 0;

    if (isMuted) return;
    const chimes = chimesRef.current;
    if (swept > 10) {
      chimes?.playInBackground({ count: 2, seconds: 0.1, volume: 0.07 });
    }
    if (landings > 0) {
      const count = Math.min(5, Math.ceil(landings / 15));
      const sound = { count, seconds: 0.06, volume: 0.1, pitch: 0.4 };
      chimes?.playInBackground(sound);
    }
  });

  useEffect(() => {
    const frame = frameRef.current!;
    let stage: Stage;
    try {
      stage = new Stage();
    } catch (error) {
      console.error("Failed to start Shatter:", error);
      handleError();
      return;
    }
    stageRef.current = stage;
    frame.append(stage.canvas);

    // Resizing clears the canvas, so it waits until right before a frame.
    let isResized = true;
    const observer = new ResizeObserver(() => {
      isResized = true;
    });
    observer.observe(frame);

    let lastTime = performance.now();
    const loop = (time: number) => {
      const seconds = Math.min(MAX_FRAME_SECONDS, (time - lastTime) / 1000);
      lastTime = time;
      if (isResized) stage.resize(frame.clientWidth, frame.clientHeight);
      isResized = false;
      advance(stage, seconds);
      animation = requestAnimationFrame(loop);
    };
    let animation = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(animation);
      observer.disconnect();
      stage.dispose();
    };
  }, []);

  // Sound is only allowed once a finger has lifted or a key was pressed.
  useEffect(() => {
    const unlock = () => {
      chimesRef.current ??= new Chimes();
      chimesRef.current.unlock();
    };
    window.addEventListener("pointerup", unlock, true);
    window.addEventListener("keydown", unlock, true);
    return () => {
      window.removeEventListener("pointerup", unlock, true);
      window.removeEventListener("keydown", unlock, true);
      chimesRef.current?.close();
      chimesRef.current = null;
    };
  }, []);

  useEffect(() => {
    const keys = keysRef.current;
    const press = (event: KeyboardEvent) => {
      if (!(event.code in STEERING_KEYS) || isTypingTarget(event.target))
        return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      event.preventDefault();
      keys.add(event.code);
    };
    const release = (event: KeyboardEvent) => keys.delete(event.code);
    const releaseAll = () => keys.clear();

    window.addEventListener("keydown", press);
    window.addEventListener("keyup", release);
    window.addEventListener("blur", releaseAll);
    return () => {
      window.removeEventListener("keydown", press);
      window.removeEventListener("keyup", release);
      window.removeEventListener("blur", releaseAll);
    };
  }, []);

  const aim = ({ clientX, clientY, currentTarget }: React.PointerEvent) => {
    const { clientWidth, clientHeight } = currentTarget;
    stageRef.current?.aim(
      (clientX / clientWidth) * 2 - 1,
      1 - (clientY / clientHeight) * 2,
    );
  };

  const cancelPress = () => {
    pressRef.current = null;
    stageRef.current?.cancelHold();
  };

  const press = (event: React.PointerEvent) => {
    const point = toPoint(event);
    // A new gesture, so the mouse must not count as one of its fingers.
    if (event.isPrimary) pointersRef.current.clear();
    pointersRef.current.set(event.pointerId, point);
    event.currentTarget.setPointerCapture(event.pointerId);

    const isSecondFinger = event.pointerType === "touch" && !event.isPrimary;
    if (event.button === RIGHT_BUTTON) {
      // The menu would open wherever the button is let go.
      const once = { once: true, capture: true };
      window.addEventListener("contextmenu", preventMenu, once);
    }
    if (event.button === RIGHT_BUTTON || isSecondFinger) {
      cancelPress();
      return;
    }
    pressRef.current = point;
    aim(event);
    stageRef.current?.hold();
  };

  const move = (event: React.PointerEvent) => {
    const stage = stageRef.current;
    const pointers = pointersRef.current;
    const point = toPoint(event);
    const last = pointers.get(event.pointerId) ?? point;
    pointers.set(event.pointerId, point);

    const fingers = event.pointerType === "touch" ? pointers.size : 1;
    if (event.buttons === RIGHT_BUTTON || fingers > 1) {
      stage?.orbit(
        (-(point.x - last.x) * RADIANS_PER_PIXEL) / fingers,
        ((point.y - last.y) * RADIANS_PER_PIXEL) / fingers,
      );
    }
    if (fingers > 1) {
      const other = [...pointers].find(([id]) => id !== event.pointerId)![1];
      stage?.zoom(getDistance(last, other) / getDistance(point, other));
    }
    if (event.buttons === RIGHT_BUTTON || fingers > 1) return;

    if (pressRef.current && getDistance(point, pressRef.current) > DRAG_PIXELS)
      cancelPress();
    aim(event);
    const pixelsPerMs =
      getDistance(point, last) / Math.max(1, point.time - last.time);
    stage?.sweep(Math.min(2.5, pixelsPerMs * SWEEP_STRENGTH));
  };

  const release = (event: React.PointerEvent) => {
    if (event.pointerType !== "mouse")
      pointersRef.current.delete(event.pointerId);
    if (!pressRef.current) return;

    pressRef.current = null;
    const charge = stageRef.current?.release();
    if (isMuted || charge == null) return;
    chimesRef.current?.play({
      count: 8 + charge * 20,
      seconds: 0.25 + charge * 1.2,
      volume: 0.2,
    });
  };

  return (
    <div
      ref={frameRef}
      role="img"
      aria-label="Thousands of small cubes that hold a shape"
      className="absolute inset-0 cursor-crosshair touch-none"
      onPointerDown={press}
      onPointerMove={move}
      onPointerUp={release}
      onPointerCancel={(event) => {
        pointersRef.current.delete(event.pointerId);
        cancelPress();
      }}
      onWheel={(event) => stageRef.current?.zoom(1 + event.deltaY * 0.0008)}
    />
  );
}
