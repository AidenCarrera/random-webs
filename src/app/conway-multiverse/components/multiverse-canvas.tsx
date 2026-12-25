import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type RefObject,
} from "react";

import { useDrawing } from "../hooks/use-drawing";
import { useMapGestures } from "../hooks/use-map-gestures";
import { getCenter, GRID, locate, ruleAt, TILE } from "../lib/atlas";
import { findLandmark } from "../lib/landmarks";
import type { Pattern } from "../lib/patterns";
import { ruleString, type Rule } from "../lib/rules";
import { STATES } from "../lib/multiverse";
import {
  CLEAR_TILE,
  LENS_SIZE,
  Stage,
  type Report,
  type StageState,
} from "../lib/stage";
import styles from "../styles.module.css";
import { Labels, toBreakable } from "./labels";

const MAX_FRAME_SECONDS = 0.1;
/** Big enough for a finger, which is what the first tap zooms to. */
const TOUCH_TILE = CLEAR_TILE + 8;

type MultiverseCanvasProps = {
  stageRef: RefObject<Stage | null>;
  state: StageState;
  report: Report | null;
  stamp: Pattern | null;
  onOpen: (rule: Rule) => void;
  onReport: (report: Report) => void;
  onError: () => void;
};

export function MultiverseCanvas({
  stageRef,
  state,
  report,
  stamp,
  onOpen,
  onReport,
  onError,
}: MultiverseCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const labelsRef = useRef<HTMLDivElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const [hovered, setHovered] = useState<Rule | null>(null);
  const [range, setRange] = useState<number[] | null>(null);
  const isMap = state.rule === null;

  const getState = useEffectEvent(() => state);
  const handleReport = useEffectEvent(onReport);
  const handleError = useEffectEvent(onError);

  /** Moves everything on top of the canvas along with it. */
  const followStage = useEffectEvent((stage: Stage) => {
    const { camera, hovered: tile, lens, visibleRange } = stage;
    const labels = labelsRef.current!;
    const tip = tipRef.current!;
    for (const [name, value] of Object.entries(camera.view)) {
      labels.style.setProperty(`--${name}`, String(value));
    }
    labels.toggleAttribute("data-hidden", !stage.isOnMap);
    tip.hidden = lens === null;
    if (lens) tip.style.translate = `${lens.x}px ${lens.y + LENS_SIZE}px`;

    const rule = tile && ruleAt(tile);
    if (rule !== hovered) setHovered(rule);
    if (String(visibleRange) !== String(range)) setRange(visibleRange);
  });

  useEffect(() => {
    const canvas = canvasRef.current!;
    let animation = 0;

    const start = () => {
      let stage: Stage;
      try {
        stage = new Stage(canvas, (report) => handleReport(report));
      } catch (error) {
        console.error("Failed to start Conway Multiverse:", error);
        handleError();
        return;
      }
      stageRef.current = stage;

      let lastTime: number | undefined;
      const loop = (time: number) => {
        const seconds = (time - (lastTime ?? time)) / 1000;
        lastTime = time;
        stage.update(Math.min(MAX_FRAME_SECONDS, seconds), getState());
        followStage(stage);
        animation = requestAnimationFrame(loop);
      };
      animation = requestAnimationFrame(loop);
    };
    const pause = (event: Event) => {
      // Without this the browser never gives the context back.
      event.preventDefault();
      cancelAnimationFrame(animation);
    };

    start();
    canvas.addEventListener("webglcontextlost", pause);
    canvas.addEventListener("webglcontextrestored", start);
    return () => {
      cancelAnimationFrame(animation);
      canvas.removeEventListener("webglcontextlost", pause);
      canvas.removeEventListener("webglcontextrestored", start);
    };
  }, [stageRef]);

  const mapGestures = useMapGestures(
    canvasRef,
    stageRef,
    isMap,
    (tile, isTouch) => {
      const { camera } = stageRef.current!;
      const isTooSmall = camera.view.zoom * TILE < CLEAR_TILE;
      if (isTouch && isTooSmall) {
        camera.flyTo({ ...getCenter(tile), zoom: TOUCH_TILE / TILE });
      } else {
        onOpen(ruleAt(tile));
      }
    },
  );
  const drawing = useDrawing(stageRef, stamp);

  const tile = hovered === null ? null : locate(hovered);
  const index = tile ? tile.row * GRID + tile.column : 0;

  return (
    <div className={styles.stage}>
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={
          isMap
            ? "Map of 2,116 universes. Click one to step inside."
            : `Universe ${ruleString(state.rule!)}. Click or drag to draw cells.`
        }
        data-map={isMap || undefined}
        onContextMenu={(event) => event.preventDefault()}
        {...(isMap ? mapGestures : drawing)}
      />
      <Labels ref={labelsRef} range={range} />
      <div ref={tipRef} aria-hidden="true" hidden className={styles.tip}>
        {hovered !== null && (
          <>
            <strong>{toBreakable(hovered)}</strong>
            {findLandmark(hovered)?.name}
            {report && (
              <span data-state={STATES[report.census.states[index]]}>
                {STATES[report.census.states[index]]},{" "}
                {report.census.populations[index]} cells
              </span>
            )}
          </>
        )}
      </div>
      {report?.population === 0 && (
        <p className={styles.empty}>Nothing lives here. Draw some cells.</p>
      )}
    </div>
  );
}
