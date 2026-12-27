"use client";

import localFont from "next/font/local";
import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { flushSync } from "react-dom";

import { isTypingTarget } from "@/lib/keyboard";

import { Board } from "./components/board";
import { MakeSection, type Settings } from "./components/make-section";
import { Printout } from "./components/printout";
import { SolveSection, type Tally } from "./components/solve-section";
import {
  colorStore,
  isLight,
  SCHEMES,
  toStyle,
  type Colors,
} from "./lib/colors";
import { Labyrinth, type Status } from "./lib/labyrinth";
import { METHODS } from "./lib/methods";
import { createPlan } from "./lib/plans";
import { SOLVERS } from "./lib/solvers";
import styles from "./styles.module.css";

const rounded = localFont({
  src: [
    {
      path: "../../../public/fonts/m-plus-rounded-500-latin.woff2",
      weight: "500",
    },
    {
      path: "../../../public/fonts/m-plus-rounded-800-latin.woff2",
      weight: "800",
    },
  ],
});

const FIRST_SETTINGS: Settings = {
  shape: "Square",
  method: 0,
  size: 16,
  loops: 20,
};

const FIRST_STATUS: Status = {
  phase: "drafting",
  steps: 0,
  best: 0,
  search: null,
};

const BREADTH_FIRST = 1;

function describe({ phase, steps, best, search }: Status) {
  if (phase === "drafting") return "Cutting the paths…";
  if (search?.steps === null) {
    return `${SOLVERS[search.solver].name} is looking…`;
  }
  if (search) {
    return search.steps === 0
      ? "There is no way out."
      : `The way out takes ${search.steps} steps.`;
  }
  if (phase === "escaped") {
    return steps <= best
      ? `You're out in ${steps} steps, the shortest way there is!`
      : `You're out in ${steps} steps! The shortest way takes ${best}.`;
  }
  if (steps === 0) return "Use the arrow keys, or hold where you want to go.";
  return steps === 1 ? "1 step" : `${steps} steps`;
}

/** Releases focus after a click, so the shortcuts keep working. */
function blurAfterClick(event: React.MouseEvent) {
  const isMouseClick = event.detail > 0;
  if (isMouseClick && event.target instanceof Element) {
    event.target.closest<HTMLElement>("button, [type=range]")?.blur();
  }
}

export default function MazeGenerator() {
  const labyrinthRef = useRef<Labyrinth>(null);
  const [settings, setSettings] = useState(FIRST_SETTINGS);
  const colors = useSyncExternalStore(
    colorStore.subscribe,
    colorStore.get,
    () => SCHEMES.Lagoon,
  );
  const [status, setStatus] = useState(FIRST_STATUS);
  const [tally, setTally] = useState<Tally>({});
  const [isEditing, setIsEditing] = useState(false);
  /** Kept as an element, so it only renders again for the next print. */
  const [printout, setPrintout] = useState<React.ReactNode>(null);

  const isDrafting = status.phase === "drafting";

  const draft = ({ shape, size, method, loops } = settings) => {
    labyrinthRef.current = new Labyrinth(
      createPlan(shape, size),
      METHODS[method],
      loops / 100,
    );
    setTally({});
  };

  const changeSettings = (change: Partial<Settings>) => {
    const next = { ...settings, ...change };
    setSettings(next);
    draft(next);
  };

  /** Runs on every frame, so it only keeps what is new. */
  const followStatus = (next: Status) => {
    if (JSON.stringify(next) === JSON.stringify(status)) return;
    setStatus(next);
    const { search } = next;
    if (search) setTally({ ...tally, [search.solver]: search });
    // From somewhere else, the results would be different.
    else if (next.steps !== status.steps) setTally({});
  };

  /** Other solvers would have to look again. */
  const keepCurrentResult = () => {
    const search = labyrinthRef.current?.status.search;
    setTally(search ? { [search.solver]: search } : {});
  };

  const print = (printColors?: Colors) => {
    const labyrinth = labyrinthRef.current;
    if (!labyrinth) return;
    // The dialog opens right away, so the page has to be ready for it.
    flushSync(() =>
      setPrintout(
        <Printout
          // The labyrinth changes in place, so every print starts from scratch.
          key={performance.now()}
          labyrinth={labyrinth}
          colors={printColors}
        />,
      ),
    );
    window.print();
  };

  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
    if (isTypingTarget(event.target)) return;
    const key = event.key.toLowerCase();
    if (key === "g") draft();
    else if (key === "e") setIsEditing(!isEditing);
    else if (key === "enter" && !(event.target instanceof HTMLButtonElement)) {
      if (isDrafting) labyrinthRef.current?.finishDraft();
      else labyrinthRef.current?.solve(BREADTH_FIRST);
    }
  });

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <>
      <main
        className={`${rounded.className} ${styles.root}`}
        style={toStyle(colors)}
        data-dark={isLight(colors.walls) || undefined}
        onClick={blurAfterClick}
      >
        <h1>Labyrinth</h1>

        <Board
          labyrinthRef={labyrinthRef}
          colors={colors}
          isEditing={isEditing}
          onEmpty={() => draft()}
          onStatus={followStatus}
          onEdit={keepCurrentResult}
        />
        <div className={styles.status}>
          {/* Reading out every single step would be too much. */}
          <p
            aria-live={
              status.phase === "open" && status.steps > 0 ? "off" : "polite"
            }
          >
            {describe(status)}
          </p>
          {status.steps > 0 && (
            <button
              type="button"
              onClick={() => labyrinthRef.current?.restart()}
            >
              Start over
            </button>
          )}
        </div>

        <MakeSection
          settings={settings}
          onChange={changeSettings}
          colors={colors}
          onColorsChange={colorStore.update}
          isDrafting={isDrafting}
          onDraft={() => draft()}
          onSkip={() => labyrinthRef.current?.finishDraft()}
          isEditing={isEditing}
          onEditingToggle={() => setIsEditing(!isEditing)}
        />

        <div className={styles.side}>
          <SolveSection
            tally={tally}
            current={status.search?.solver ?? null}
            isDisabled={isDrafting}
            onSolve={(solver) => labyrinthRef.current?.solve(solver)}
            onClear={
              status.steps > 0 || status.search
                ? () => labyrinthRef.current?.restart()
                : undefined
            }
          />
          <div role="group" aria-label="Print" className={styles.print}>
            <p className={styles.label}>Print</p>
            <div className={styles.buttons}>
              <button
                type="button"
                disabled={isDrafting}
                onClick={() => print()}
              >
                Black &amp; white
              </button>
              <button
                type="button"
                disabled={isDrafting}
                onClick={() => print(colors)}
              >
                Color
              </button>
            </div>
          </div>
        </div>
      </main>
      {printout}
    </>
  );
}
