"use client";

import confetti from "canvas-confetti";
import { RotateCcw, Volume2, VolumeX } from "lucide-react";
import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import { isTypingTarget } from "@/lib/keyboard";
import { loadFont } from "@/lib/load-font";

import {
  BOARD_SIZE,
  DROPS,
  dropTile,
  getTop,
  isSameCell,
  isStuck,
  play,
  WIN_VALUE,
  type Cell,
} from "./lib/game";
import { getLevel, getLook } from "./lib/looks";
import { GameScene } from "./lib/scene";
import { Sound } from "./lib/sound";
import { SERVER_STATE, store } from "./lib/store";
import { think } from "./lib/think";
import styles from "./styles.module.css";

const KEY_STEPS: Record<string, [row: number, col: number]> = {
  arrowup: [-1, 0],
  arrowdown: [1, 0],
  arrowleft: [0, -1],
  arrowright: [0, 1],
  w: [-1, 0],
  s: [1, 0],
  a: [0, -1],
  d: [0, 1],
};

const ROWS = Array.from({ length: BOARD_SIZE }, (_, index) => index);

function celebrate() {
  void confetti({
    particleCount: 160,
    spread: 90,
    startVelocity: 42,
    origin: { y: 0.55 },
    colors: ["#edc22e", "#f2b179", "#f67c5f", "#eee4da", "#8f7a66"],
    disableForReducedMotion: true,
  });
}

/** Fewer tiles break a tie. */
function keepRecord() {
  const { tiles, placed, record } = store.get();
  if (!isStuck(tiles)) return;
  const top = getTop(tiles);
  const isBetter =
    !record ||
    top < record.top ||
    (top === record.top && placed < record.placed);
  if (isBetter) store.set({ record: { top, placed } });
}

const hold = (value: number) => store.set({ held: value });

/** Keeps Space for dropping tiles after a button was clicked. */
const letGo = (event: React.MouseEvent<HTMLButtonElement>) => {
  if (event.detail > 0) event.currentTarget.blur();
};

export default function Game2048() {
  const game = useSyncExternalStore(
    store.subscribe,
    store.get,
    () => SERVER_STATE,
  );
  const { tiles, held, placed, record, isMuted } = game;
  /** The top tile from before the turn that's still playing out. */
  const [topBefore, setTopBefore] = useState<number | null>(null);
  const [aimed, setAimed] = useState<Cell | null>(null);
  const [news, setNews] = useState("");
  const [hasFailed, setHasFailed] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<GameScene>(null);
  const soundRef = useRef<Sound>(null);
  const isPressingRef = useRef(false);

  const isBusy = topBefore !== null;
  const top = topBefore ?? getTop(tiles);
  const hasLost = !isBusy && isStuck(tiles);
  const hasMadeIt = !isBusy && top >= WIN_VALUE;
  const isOver = hasLost || hasMadeIt;

  useEffect(() => {
    const sound = new Sound();
    soundRef.current = sound;
    let scene: GameScene | undefined;
    let isGone = false;

    const start = async () => {
      const { fontFamily } = getComputedStyle(document.body);
      // The numbers are painted once, so the font has to be there first.
      await loadFont(`800 100px ${fontFamily}`);
      if (isGone) return;
      try {
        scene = new GameScene({
          canvas: canvasRef.current!,
          stage: stageRef.current!,
          sound,
          fontFamily,
          isCalm: matchMedia("(prefers-reduced-motion: reduce)").matches,
          onWin: celebrate,
          onIdle: () => {
            setTopBefore(null);
            keepRecord();
          },
        });
        scene.hold(store.get().held);
        scene.reset(store.get().tiles);
        sceneRef.current = scene;
      } catch (error) {
        console.error(error);
        setHasFailed(true);
      }
    };
    void start();

    return () => {
      isGone = true;
      sceneRef.current = null;
      scene?.close();
      sound.close();
    };
  }, []);

  useEffect(() => {
    if (soundRef.current) soundRef.current.isMuted = isMuted;
  }, [isMuted]);

  useEffect(() => sceneRef.current?.hold(held), [held]);

  const aim = (cell: Cell | null) => {
    setAimed(cell);
    sceneRef.current?.aim(cell);
  };

  const cellAt = (x: number, y: number): Cell | null => {
    if (sceneRef.current) return sceneRef.current.cellAt(x, y);
    const box = stageRef.current!.getBoundingClientRect();
    const col = Math.floor(((x - box.left) / box.width) * BOARD_SIZE);
    const row = Math.floor(((y - box.top) / box.height) * BOARD_SIZE);
    return ROWS.includes(row) && ROWS.includes(col) ? { row, col } : null;
  };

  const drop = (cell: Cell) => {
    if (isBusy || isOver) return;
    const tile = dropTile(tiles, held, cell);
    if (!tile) {
      sceneRef.current?.refuse();
      return;
    }
    const full = [...tiles, tile];
    const direction = think(full);
    const move = direction && play(full, direction);
    store.set({ tiles: move ? move.tiles : full, placed: placed + 1 });
    setNews(direction ? `The computer slides ${direction}.` : "");
    const scene = sceneRef.current;
    if (!scene) {
      keepRecord();
      return;
    }
    setTopBefore(top);
    if (move) scene.turn(tile, move, direction);
    else scene.lose(tile);
  };

  const startOver = () => {
    store.set({ tiles: [], placed: 0 });
    setTopBefore(null);
    setNews("New game.");
    sceneRef.current?.reset([]);
  };

  const holdNext = () => hold(DROPS[(DROPS.indexOf(held) + 1) % DROPS.length]);

  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (isTypingTarget(event.target)) return;
    soundRef.current?.unlock();
    const key = event.key.toLowerCase();
    if (DROPS.includes(Number(key))) {
      hold(Number(key));
      return;
    }

    const step = KEY_STEPS[key];
    if (step) {
      event.preventDefault();
      const clamp = (index: number) =>
        Math.min(BOARD_SIZE - 1, Math.max(0, index));
      const next = aimed
        ? { row: clamp(aimed.row + step[0]), col: clamp(aimed.col + step[1]) }
        : { row: 1, col: 1 };
      aim(next);
      const below = tiles.find((tile) => isSameCell(tile, next));
      setNews(
        `Row ${next.row + 1}, column ${next.col + 1}, ${below?.value ?? "empty"}.`,
      );
      return;
    }

    if (key !== " " && key !== "enter") return;
    const isOnButton =
      event.target instanceof Element && event.target.closest("button, a");
    if (isOnButton) return;
    event.preventDefault();
    if (event.repeat) return;
    if (isOver) startOver();
    else if (aimed) drop(aimed);
  });

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const isBest = record?.top === top && record.placed === placed;
  const count = `${placed} ${placed === 1 ? "tile" : "tiles"}`;

  return (
    <main
      className={styles.game}
      style={{ "--heat": top > 0 ? getLevel(top) : 0 } as React.CSSProperties}
      // Touches only allow sound once they end.
      onPointerUpCapture={() => soundRef.current?.unlock()}
    >
      <canvas ref={canvasRef} aria-hidden="true" className={styles.canvas} />
      <div className={styles.container}>
        <div className={styles.heading}>
          <h1 className={hasLost ? styles.missed : undefined}>2048</h1>
          <dl className={styles.scores}>
            <div>
              <dt>Its best</dt>
              <dd>{top || "–"}</dd>
            </div>
            <div>
              <dt>Tiles</dt>
              <dd>{placed}</dd>
            </div>
            <div>
              <dt>Record</dt>
              <dd>
                {record ? (
                  <>
                    {record.top} <small>in {record.placed}</small>
                  </>
                ) : (
                  "–"
                )}
              </dd>
            </div>
          </dl>
        </div>

        <div
          ref={stageRef}
          role="group"
          aria-label="2048 board"
          className={styles.stage}
          onPointerDown={(event) => {
            if (event.button === 2) holdNext();
            if (!event.isPrimary || event.button !== 0) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            isPressingRef.current = true;
            aim(cellAt(event.clientX, event.clientY));
          }}
          onPointerMove={(event) => {
            if (!event.isPrimary) return;
            const cell = cellAt(event.clientX, event.clientY);
            if (cell?.row !== aimed?.row || cell?.col !== aimed?.col) aim(cell);
          }}
          onPointerUp={(event) => {
            if (!event.isPrimary || !isPressingRef.current) return;
            isPressingRef.current = false;
            const cell = cellAt(event.clientX, event.clientY);
            if (cell) drop(cell);
            if (event.pointerType !== "mouse") aim(null);
          }}
          onPointerCancel={() => {
            isPressingRef.current = false;
            aim(null);
          }}
          onPointerLeave={() => aim(null)}
          onContextMenu={(event) => event.preventDefault()}
        >
          <table className={hasFailed ? styles.flat : "sr-only"}>
            <tbody>
              {ROWS.map((row) => (
                <tr key={row}>
                  {ROWS.map((col) => {
                    const tile = tiles.find((other) =>
                      isSameCell(other, { row, col }),
                    );
                    const look = tile && getLook(tile.value);
                    return (
                      <td
                        key={col}
                        className={
                          aimed && isSameCell(aimed, { row, col })
                            ? styles.aimed
                            : undefined
                        }
                        style={{ background: look?.color, color: look?.ink }}
                      >
                        {tile?.value ?? <span className="sr-only">Empty</span>}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className={styles.below}>
          {isOver ? (
            <div className={styles.result}>
              <strong>
                {hasLost ? `Stuck at ${top}!` : "It made it to 2048."}
              </strong>
              <span>
                {hasMadeIt
                  ? `You helped with all ${count}.`
                  : `It took you ${count}${isBest ? ", your best yet" : ""}.`}
              </span>
            </div>
          ) : (
            <>
              <div
                role="group"
                aria-label="Tile to drop"
                className={styles.picks}
              >
                {DROPS.map((value) => {
                  const { color, ink } = getLook(value);
                  return (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={value === held}
                      onClick={(event) => {
                        hold(value);
                        letGo(event);
                      }}
                      style={{ background: color, color: ink }}
                    >
                      {value}
                    </button>
                  );
                })}
              </div>
              <p>
                <strong>The computer is playing 2048.</strong> You drop its
                tiles. Get it stuck as early as you can.
                <span className={styles.mouseHint}>
                  {" "}
                  Right-click to switch.
                </span>
              </p>
            </>
          )}
          <div className={styles.buttons}>
            <button
              type="button"
              aria-label={isMuted ? "Turn sound on" : "Turn sound off"}
              title={isMuted ? "Turn sound on" : "Turn sound off"}
              onClick={(event) => {
                store.set({ isMuted: !isMuted });
                letGo(event);
              }}
              className={styles.button}
            >
              {isMuted ? <VolumeX size={20} /> : <Volume2 size={20} />}
            </button>
            <button
              type="button"
              aria-label={isOver ? undefined : "New game"}
              title={isOver ? undefined : "New game"}
              onClick={(event) => {
                startOver();
                letGo(event);
              }}
              className={styles.button}
            >
              {isOver ? "Play again" : <RotateCcw size={20} />}
            </button>
          </div>
        </div>
      </div>

      {/* Screen readers only notice changes to something already there. */}
      <p role="status" className="sr-only">
        {!isOver && news}
        {hasLost && `The computer is stuck at ${top} after ${count}.`}
        {hasMadeIt && "The computer reached 2048."}
      </p>
    </main>
  );
}
