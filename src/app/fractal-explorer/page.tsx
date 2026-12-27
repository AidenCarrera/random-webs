"use client";

import { Settings2, Volume2, VolumeX, X } from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { ExportPreviewModal } from "@/components/ExportPreviewModal";
import { isTypingTarget } from "@/lib/keyboard";

import { DepthGauge } from "./components/depth-gauge";
import { Dock } from "./components/dock";
import { FractalCanvas } from "./components/fractal-canvas";
import { Lens } from "./components/lens";
import { Places } from "./components/places";
import { SettingsPanel } from "./components/settings-panel";
import { useSettings } from "./hooks/use-settings";
import { useSound } from "./hooks/use-sound";
import { Camera, type Point } from "./lib/camera";
import { toNumber } from "./lib/fixed";
import type { Landmark } from "./lib/landmarks";
import { readView, writeView } from "./lib/location";
import { createPlace, getDepth, type Place } from "./lib/orbit";
import { PALETTES } from "./lib/palettes";
import type { Renderer } from "./lib/renderer";
import {
  getDifference,
  getMaxSteps,
  JULIA_VIEW,
  MANDELBROT_VIEW,
  SPAN,
} from "./lib/view";
import styles from "./styles.module.css";

const SAVE_DELAY_MS = 400;
const KEY_ZOOM = 1.8;
/** How each arrow moves the picture, in pixels per second. */
const ARROWS: Record<string, Point> = {
  ArrowLeft: { x: 450, y: 0 },
  ArrowRight: { x: -450, y: 0 },
  ArrowUp: { x: 0, y: -450 },
  ArrowDown: { x: 0, y: 450 },
};

/** Releases focus after a click, so the shortcuts keep working. */
function blurAfterClick(event: React.MouseEvent) {
  const isMouseClick = event.detail > 0;
  if (isMouseClick && event.target instanceof Element) {
    event.target.closest<HTMLElement>("button, input")?.blur();
  }
}

export default function FractalExplorer() {
  const rendererRef = useRef<Renderer>(null);
  const settingsButtonRef = useRef<HTMLButtonElement>(null);
  const [camera] = useState(() => new Camera(MANDELBROT_VIEW));
  const [settings, updateSettings] = useSettings();
  const [view, setView] = useState(MANDELBROT_VIEW);
  const [isDiving, setIsDiving] = useState(false);
  // Where to return to from a Julia set.
  const [lastView, setLastView] = useState(MANDELBROT_VIEW);
  const [probe, setProbe] = useState(() => createPlace(-0.8, 0.156));
  const [isPinned, setIsPinned] = useState(false);
  const [openPanel, setOpenPanel] = useState<"settings" | "places" | null>(
    null,
  );
  const [isSoundOn, setIsSoundOn] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);
  const [snapshot, setSnapshot] = useState<string | null>(null);

  const { palette, isHintOpen } = settings;
  const { seed } = view;
  const soundRef = useSound(isSoundOn, palette, () => setIsSoundOn(false));

  const openLink = useEffectEvent(() => {
    const linked = readView(window.location.hash);
    if (linked) camera.show(linked);
  });

  useEffect(() => {
    openLink();
    window.addEventListener("hashchange", openLink);
    return () => window.removeEventListener("hashchange", openLink);
  }, []);

  useEffect(() => {
    if (view === MANDELBROT_VIEW) return;
    const timeout = setTimeout(
      () => window.history.replaceState(null, "", writeView(view)),
      SAVE_DELAY_MS,
    );
    return () => clearTimeout(timeout);
  }, [view]);

  const swap = () => {
    const change = () => {
      if (seed) {
        camera.show({ ...lastView });
        setProbe(seed);
        return;
      }
      setLastView(camera.view);
      setIsPinned(false);
      camera.show({ ...JULIA_VIEW, seed: probe });
    };
    // Opens out from the lens in browsers that can.
    if (document.startViewTransition) document.startViewTransition(change);
    else change();
  };

  const goHome = () => {
    const { center, zoom } = seed ? JULIA_VIEW : MANDELBROT_VIEW;
    camera.flyTo(center, zoom);
  };

  const visit = ({ view: next }: Landmark) => {
    setOpenPanel(null);
    if (next.seed && !seed) setLastView(camera.view);
    // There is no path between two different sets.
    if (seed || next.seed) camera.show({ ...next, zoom: next.zoom / 3 });
    camera.flyTo(next.center, next.zoom);
  };

  const toggleDive = () => {
    if (camera.isDiving) camera.stop();
    else camera.dive();
    setIsDiving(camera.isDiving);
  };

  const hover = (place: Place) => {
    if (!seed && !isPinned) setProbe(place);
    if (!soundRef.current) return;
    const depth = getDepth(place, seed, getMaxSteps(view.zoom, 1));
    const spot = { x: toNumber(place.x), y: toNumber(place.y) };
    soundRef.current.play(spot, depth);
  };

  const download = () => {
    // The link that gets shared has to match the picture.
    camera.stop();
    window.history.replaceState(null, "", writeView(camera.view));
    setSnapshot(rendererRef.current!.capture());
  };

  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey || snapshot) return;
    if (event.key === "Escape" && openPanel) {
      setOpenPanel(null);
      if (openPanel === "settings") settingsButtonRef.current?.focus();
    }
    if (isTypingTarget(event.target)) return;

    if (event.key in ARROWS) {
      event.preventDefault();
      camera.throw(ARROWS[event.key]);
    } else if (event.key === "+" || event.key === "=") {
      camera.zoomBy(KEY_ZOOM);
    } else if (event.key === "-" || event.key === "_") {
      camera.zoomBy(1 / KEY_ZOOM);
    } else if (event.repeat) {
      return;
    } else if (
      event.key === " " &&
      !(event.target instanceof HTMLButtonElement)
    ) {
      event.preventDefault();
      toggleDive();
    } else if (event.key === "0") goHome();
  });

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const colors = PALETTES[palette];
  const pin = getDifference(probe, view.center);

  return (
    <>
      <main
        className={styles.root}
        style={
          {
            "--gradient": `${colors.slice(1).join(", ")}`,
            "--accent": colors[4],
          } as React.CSSProperties
        }
        onClick={blurAfterClick}
      >
        <h1 className="sr-only">Fractal Explorer</h1>

        <FractalCanvas
          camera={camera}
          rendererRef={rendererRef}
          settings={settings}
          onMove={() => {
            setView(camera.view);
            setIsDiving(camera.isDiving);
            // Up close, the set looks like the Julia set of the same spot.
            const { seed: isJulia, center } = camera.view;
            if (camera.isFlying && !isPinned && !isJulia) setProbe(center);
          }}
          onHover={hover}
          onClick={(place, isTouch) => {
            hover(place);
            if (seed) return;
            setProbe(place);
            setIsPinned(isTouch || !isPinned);
          }}
          onError={() => setHasFailed(true)}
        />

        {hasFailed ? (
          <p role="alert" className={styles.error}>
            This browser can&apos;t draw the fractal.
          </p>
        ) : (
          <>
            {isPinned && !seed && (
              <span
                className={styles.pin}
                style={{
                  left: `calc(50% + ${(pin.x * view.zoom * 100) / SPAN}vmin)`,
                  top: `calc(50% - ${(pin.y * view.zoom * 100) / SPAN}vmin)`,
                }}
              />
            )}

            <DepthGauge
              zoom={view.zoom}
              onZoom={(zoom) => camera.goToDepth(zoom)}
            />

            <div className={styles.corner}>
              <button
                type="button"
                aria-pressed={isSoundOn}
                title={isSoundOn ? "Mute" : "Hear it"}
                aria-label="Sound"
                onClick={() => setIsSoundOn(!isSoundOn)}
              >
                {isSoundOn ? (
                  <Volume2 aria-hidden="true" />
                ) : (
                  <VolumeX aria-hidden="true" />
                )}
              </button>
              <button
                ref={settingsButtonRef}
                type="button"
                aria-expanded={openPanel === "settings"}
                aria-controls="fractal-settings"
                onClick={() =>
                  setOpenPanel(openPanel === "settings" ? null : "settings")
                }
              >
                {openPanel === "settings" ? (
                  <X aria-hidden="true" />
                ) : (
                  <Settings2 aria-hidden="true" />
                )}
                Settings
              </button>
            </div>

            {openPanel === "settings" && (
              <SettingsPanel
                settings={settings}
                onChange={updateSettings}
                onDownload={download}
              />
            )}

            <Lens
              seed={seed}
              probe={probe}
              settings={settings}
              onSeedChange={(next) =>
                camera.show({ ...camera.view, seed: next })
              }
              onSwap={swap}
            />

            <div className={styles.bottom}>
              {openPanel === "places" && (
                <Places settings={settings} onVisit={visit} />
              )}
              {isHintOpen && openPanel === null && (
                <div className={styles.hint}>
                  <p className="pointer-coarse:hidden">
                    Scroll to zoom in, as far as you like. Point anywhere to see
                    its Julia set, and click to keep it.
                  </p>
                  <p className="hidden pointer-coarse:block">
                    Pinch to zoom in, as far as you like. Tap anywhere to see
                    its Julia set.
                  </p>
                  <button
                    type="button"
                    onClick={() => updateSettings({ isHintOpen: false })}
                    aria-label="Close hint"
                  >
                    <X aria-hidden="true" />
                  </button>
                </div>
              )}
              <Dock
                isDiving={isDiving}
                onDive={toggleDive}
                isPlacesOpen={openPanel === "places"}
                onPlacesToggle={() =>
                  setOpenPanel(openPanel === "places" ? null : "places")
                }
                onHome={goHome}
              />
            </div>
          </>
        )}
      </main>

      {/* Outside, or the home link would show through it. */}
      {snapshot && (
        <ExportPreviewModal
          title="Fractal Snapshot"
          description="Download this view as an image, or share a link that opens right here."
          fileName={`fractal-${palette.toLowerCase()}.png`}
          imageSrc={snapshot}
          onClose={() => setSnapshot(null)}
        />
      )}
    </>
  );
}
