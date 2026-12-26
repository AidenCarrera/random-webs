"use client";

import localFont from "next/font/local";
import { X } from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { ExportPreviewModal } from "@/components/ExportPreviewModal";
import { isTypingTarget } from "@/lib/keyboard";

import { Headline } from "./components/headline";
import { PlanetEditor, type EditorTab } from "./components/planet-editor";
import { Rail } from "./components/rail";
import { Space } from "./components/space";
import { StarEditor } from "./components/star-editor";
import { SystemMenu } from "./components/system-menu";
import {
  NORMAL_SPEED,
  TimeControls,
  toSpeed,
} from "./components/time-controls";
import { Tools } from "./components/tools";
import { useMusic } from "./hooks/use-music";
import { useSettings } from "./hooks/use-settings";
import { useLinks, useSystem } from "./hooks/use-system";
import { moveTo, reshape } from "./lib/orbit";
import { inventPlanet } from "./lib/presets";
import { STAR_ID } from "./lib/shots";
import type { Stage } from "./lib/stage";
import { STARS } from "./lib/stars";
import type { Planet, System } from "./lib/system";

const jost = localFont({
  src: "../../../public/fonts/jost-variable-latin.woff2",
  weight: "100 900",
});

const TOUR_STOP_MS = 11_000;
const UNDO_MS = 7000;

/** Releases focus after a click, so the shortcuts keep working. */
function blurAfterClick(event: React.MouseEvent) {
  const isMouseClick = event.detail > 0;
  if (isMouseClick && event.target instanceof Element) {
    event.target.closest<HTMLElement>("button, input[type=range]")?.blur();
  }
}

export default function SolarSystem() {
  const [stage, setStage] = useState<Stage | null>(null);
  const [system, setSystem] = useSystem();
  const [settings, updateSettings] = useSettings();
  const [visits, setVisits] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editorTab, setEditorTab] = useState<EditorTab | null>(null);
  const [openMenu, setOpenMenu] = useState<"systems" | "view" | null>(null);
  const [speed, setSpeed] = useState(NORMAL_SPEED);
  const [isPaused, setIsPaused] = useState(false);
  const [isThrowing, setIsThrowing] = useState(false);
  const [isTouring, setIsTouring] = useState(false);
  const [movingId, setMovingId] = useState<string | null>(null);
  const [undo, setUndo] = useState<{ label: string; system: System } | null>(
    null,
  );
  const [snapshot, setSnapshot] = useState<string | null>(null);
  const [hasFailed, setHasFailed] = useState(false);
  /** What a planet's orbit was like before it got dragged away. */
  const beforeMoveRef = useRef<System>(null);
  const headlineRef = useRef<HTMLDivElement>(null);

  const { hasSound, showOrbits, showNames, showZone } = settings;
  const musicRef = useMusic(hasSound);

  const selected = system.planets.find(({ id }) => id === selectedId);
  const isEditing =
    editorTab !== null && (selected !== undefined || selectedId === STAR_ID);
  const isOrbitShot = editorTab === "orbit" && selected !== undefined;

  const visit = (id: string | null) => {
    setSelectedId(id);
    setEditorTab(null);
    setOpenMenu(null);
  };

  useLinks(() => {
    setUndo(null);
    setVisits(visits + 1);
    visit(null);
  });

  const load = (next: System) => {
    setUndo({ label: `Opened ${next.name}`, system });
    setSystem(next);
    setVisits(visits + 1);
    visit(null);
    stage?.goToToday();
  };

  /** An older undo would also take this change back. */
  const edit = (next: System) => {
    setSystem(next);
    setUndo(null);
  };

  const changePlanet = (id: string, change: Partial<Planet>) =>
    edit({
      ...system,
      planets: system.planets.map((planet) =>
        planet.id === id ? { ...planet, ...change } : planet,
      ),
    });

  const addPlanet = () => {
    const planet = inventPlanet(system);
    edit({ ...system, planets: [...system.planets, planet] });
    visit(planet.id);
    setEditorTab("planet");
  };

  const closeEditor = () => {
    setEditorTab(null);
    headlineRef.current?.focus();
  };

  const changeSystem = (change: Partial<System>) => {
    const next = { ...system, ...change };
    // A heavier star makes years shorter, which shouldn't move anything now.
    if (stage && next.mass !== system.mass) {
      next.planets = system.planets.map((planet) =>
        reshape(planet, {}, system.mass, stage.days, next.mass),
      );
    }
    edit(next);
  };

  const deletePlanet = (planet: Planet) => {
    setUndo({ label: `Deleted ${planet.name}`, system });
    setSystem({
      ...system,
      planets: system.planets.filter(({ id }) => id !== planet.id),
    });
    visit(null);
    headlineRef.current?.focus();
  };

  /** Goes to the next planet from the star, or to the one before. */
  const step = (direction: number) => {
    const planets = system.planets.toSorted((a, b) => a.distance - b.distance);
    const stops = [STAR_ID, ...planets.map(({ id }) => id)];
    const index = stops.indexOf(selectedId ?? "");
    const next = index < 0 && direction < 0 ? -1 : index + direction;
    visit(stops.at(next % stops.length)!);
  };

  const tourOn = useEffectEvent(() => step(1));

  useEffect(() => {
    if (!isTouring) return;
    const interval = setInterval(tourOn, TOUR_STOP_MS);
    return () => clearInterval(interval);
  }, [isTouring]);

  useEffect(() => {
    if (!undo) return;
    const timeout = setTimeout(() => setUndo(null), UNDO_MS);
    return () => clearTimeout(timeout);
  }, [undo]);

  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey || snapshot) return;
    if (event.key === "Escape") {
      if (isTouring) setIsTouring(false);
      else if (openMenu) setOpenMenu(null);
      else if (isThrowing) setIsThrowing(false);
      else if (isEditing) closeEditor();
      else visit(null);
      return;
    }
    if (isTypingTarget(event.target)) return;
    if (event.key === "ArrowRight" && !isEditing) step(1);
    else if (event.key === "ArrowLeft" && !isEditing) step(-1);
    else if (
      event.key === " " &&
      !event.repeat &&
      !(event.target instanceof HTMLButtonElement)
    ) {
      event.preventDefault();
      setIsPaused(!isPaused);
    }
  });

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  if (hasFailed) {
    return (
      <main className="fixed inset-0 grid place-items-center bg-black p-6 text-center text-white">
        <p role="alert">This browser can&apos;t draw the solar system.</p>
      </main>
    );
  }

  const hint = isThrowing ? "isCometHintOpen" : "isHintOpen";
  const chrome = `transition-opacity duration-700 ${isTouring ? "pointer-events-none opacity-0" : ""}`;

  return (
    <>
      <main
        className={`${jost.className} fixed inset-0 overflow-hidden bg-black text-white select-none [&_button]:cursor-pointer`}
        style={
          { "--star": STARS[system.star].colors[1] } as React.CSSProperties
        }
        onClick={blurAfterClick}
        onPointerDownCapture={() => setIsTouring(false)}
      >
        <Space
          system={system}
          view={{ id: selectedId, isOrbit: isOrbitShot, visit: visits }}
          speed={isPaused || movingId ? 0 : toSpeed(speed)}
          showOrbits={showOrbits}
          showZone={showZone || isOrbitShot || movingId !== null}
          isDrifting={isTouring}
          isEditing={isEditing}
          isThrowing={isThrowing}
          showNames={showNames && !isTouring}
          movingId={movingId}
          onStage={setStage}
          onPick={(id) => {
            if (id !== selectedId) visit(id);
          }}
          onMoveStart={(id) => {
            beforeMoveRef.current = system;
            setMovingId(id);
          }}
          onMove={(planet, spot) => {
            if (stage)
              changePlanet(planet.id, moveTo(planet, spot, system, stage.days));
          }}
          onMoveEnd={(id) => {
            setMovingId(null);
            const planet = system.planets.find((item) => item.id === id);
            if (!planet || !beforeMoveRef.current) return;
            setUndo({
              label: `Moved ${planet.name}`,
              system: beforeMoveRef.current,
            });
          }}
          onThrow={() => musicRef.current?.playThrow()}
          onCrash={(pan) => musicRef.current?.playCrash(pan)}
          onError={() => setHasFailed(true)}
        />

        {/* Keeps text readable over bright stars. */}
        <div className="pointer-events-none absolute top-0 left-0 h-112 w-160 max-w-full bg-radial-[at_0%_0%] from-black/85 to-transparent to-70%" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-48 bg-linear-to-t from-black/80 to-transparent" />

        <div
          ref={headlineRef}
          tabIndex={-1}
          className="outline-none pointer-events-none absolute top-[calc(1.25rem+env(safe-area-inset-top))] left-[calc(1.25rem+env(safe-area-inset-left))] max-w-[calc(100%-5.5rem)] md:top-8 md:left-9 [&_button]:pointer-events-auto"
        >
          <Headline
            system={system}
            selectedId={selectedId}
            isMenuOpen={openMenu === "systems"}
            isTouring={isTouring}
            isEditing={isEditing}
            onMenu={() =>
              setOpenMenu(openMenu === "systems" ? null : "systems")
            }
            onLeave={() => visit(null)}
            onEdit={() => setEditorTab("planet")}
            onDelete={() => selected && deletePlanet(selected)}
          />
          {openMenu === "systems" && (
            <SystemMenu current={system} onLoad={load} />
          )}
        </div>

        {!isEditing && (
          <div
            inert={isTouring}
            className={`${chrome} absolute top-[calc(3.25rem+env(safe-area-inset-top))] right-[calc(0.5rem+env(safe-area-inset-right))] md:top-auto md:right-6 md:bottom-7`}
          >
            <Tools
              settings={settings}
              onSettings={updateSettings}
              isViewOpen={openMenu === "view"}
              onView={() => setOpenMenu(openMenu === "view" ? null : "view")}
              isThrowing={isThrowing}
              onComet={() => setIsThrowing(!isThrowing)}
              onTour={() => {
                step(1);
                setIsTouring(true);
              }}
              onPicture={() => stage && setSnapshot(stage.capture())}
            />
          </div>
        )}

        <div
          inert={isTouring}
          className={`${chrome} pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-center gap-1 px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] md:px-9 md:pb-6 ${isEditing ? "max-md:hidden" : ""}`}
        >
          {undo && (
            <div
              role="status"
              className="pointer-events-auto mb-2 flex h-11 animate-in items-center gap-4 rounded-full bg-white pr-2 pl-5 text-black fade-in"
            >
              {undo.label}
              <button
                type="button"
                onClick={() => {
                  setSystem(undo.system);
                  setUndo(null);
                  setVisits(visits + 1);
                }}
                className="h-8 rounded-full bg-black px-4 text-sm font-medium text-white"
              >
                Undo
              </button>
            </div>
          )}
          {settings[hint] && !undo && (
            <div className="pointer-events-auto mb-2 flex items-center gap-2 rounded-3xl bg-[#0c0c12] py-1.5 pr-1.5 pl-5 text-[0.9375rem] leading-snug">
              <p>
                {isThrowing
                  ? "Pull back anywhere in space, then let go."
                  : "Tap a planet to visit it, or drag it to a new orbit."}
              </p>
              <button
                type="button"
                aria-label="Close hint"
                onClick={() => updateSettings({ [hint]: false })}
                className="grid size-9 shrink-0 place-items-center rounded-full hover:bg-white/12"
              >
                <X aria-hidden="true" className="size-4.5" />
              </button>
            </div>
          )}
          <div className="flex w-full min-w-0 flex-col items-center gap-1 lg:flex-row-reverse lg:gap-4 lg:pr-68 [&>*]:pointer-events-auto">
            <Rail
              stage={stage}
              system={system}
              selectedId={selectedId}
              onVisit={visit}
              onAdd={addPlanet}
            />
            <TimeControls
              stage={stage}
              value={speed}
              isPaused={isPaused}
              onChange={(next) => {
                setSpeed(next);
                setIsPaused(false);
              }}
              onPause={() => setIsPaused(!isPaused)}
            />
          </div>
        </div>

        {selected && editorTab && (
          <PlanetEditor
            stage={stage}
            system={system}
            planet={selected}
            tab={editorTab}
            onTab={setEditorTab}
            onChange={(change) => changePlanet(selected.id, change)}
            onReshape={(change) => {
              if (!stage) return;
              const next = reshape(selected, change, system.mass, stage.days);
              changePlanet(selected.id, next);
            }}
            onDone={closeEditor}
          />
        )}
        {selectedId === STAR_ID && isEditing && (
          <StarEditor
            system={system}
            onChange={changeSystem}
            onDone={closeEditor}
          />
        )}
      </main>

      {/* Outside, or the home link would show through it. */}
      {snapshot && (
        <ExportPreviewModal
          title="Solar System Snapshot"
          description="Download this view as an image, or share a link that opens your system."
          fileName="solar-system.png"
          imageAlt={`${system.name}, seen from space`}
          imageSrc={snapshot}
          onClose={() => setSnapshot(null)}
        />
      )}
    </>
  );
}
