"use client";

import { Settings2, X } from "lucide-react";
import localFont from "next/font/local";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { ExportPreviewModal } from "@/components/ExportPreviewModal";

import { SettingsPanel } from "./components/settings-panel";
import { SpiralCanvas } from "./components/spiral-canvas";
import { DEFAULT_SETTINGS, RANGES } from "./lib/settings";
import type { Spiral } from "./lib/spiral";
import styles from "./styles.module.css";

const rounded = localFont({
  src: "../../../public/fonts/m-plus-rounded-500-latin.woff2",
  weight: "500",
});

// Long enough to get the pointer back where it was.
const CAPTURE_SECONDS = 3;
const RINGS_PER_PIXEL = 0.04;

export default function HypnoSpiral() {
  const spiralRef = useRef<Spiral>(null);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isHintOpen, setIsHintOpen] = useState(true);
  const [hasFailed, setHasFailed] = useState(false);
  const [snapshot, setSnapshot] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);

  const tick = useEffectEvent((seconds: number) => {
    if (seconds > 1) {
      setSecondsLeft(seconds - 1);
      return;
    }
    setSecondsLeft(null);
    if (spiralRef.current) setSnapshot(spiralRef.current.capture(settings));
  });

  useEffect(() => {
    if (secondsLeft === null) return;
    const timeout = setTimeout(() => tick(secondsLeft), 1000);
    return () => clearTimeout(timeout);
  }, [secondsLeft]);

  const closeOnEscape = useEffectEvent((event: KeyboardEvent) => {
    if (event.key !== "Escape") return;
    setSecondsLeft(null);
    setIsSettingsOpen(false);
  });

  useEffect(() => {
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, []);

  const zoom = (distance: number) => {
    const { min, max } = RANGES.rings;
    setSettings((current) => {
      const rings = current.rings + distance * RINGS_PER_PIXEL;
      return { ...current, rings: Math.min(max, Math.max(min, rings)) };
    });
  };

  return (
    <main
      className={`${rounded.className} fixed inset-0 overflow-hidden bg-black text-white select-none`}
    >
      <h1 className="sr-only">Hypno Spiral</h1>

      <SpiralCanvas
        spiralRef={spiralRef}
        settings={settings}
        onZoom={zoom}
        onError={() => setHasFailed(true)}
      />

      {hasFailed ? (
        <p role="alert" className={styles.caption}>
          This browser can&apos;t draw the spiral.
        </p>
      ) : (
        isHintOpen && (
          <div className={`${styles.caption} ${styles.hint}`}>
            <p className="pointer-coarse:hidden">
              Move mouse to warp. Click to ripple. Scroll to zoom.
            </p>
            <p className="hidden pointer-coarse:block">
              Drag to warp. Tap to ripple.
            </p>
            <button
              type="button"
              onClick={() => setIsHintOpen(false)}
              aria-label="Close hint"
            >
              <X size={16} />
            </button>
          </div>
        )
      )}

      <button
        type="button"
        onClick={() => setIsSettingsOpen(!isSettingsOpen)}
        aria-expanded={isSettingsOpen}
        aria-controls="hypno-settings"
        aria-label={
          isSettingsOpen ? "Close settings menu" : "Open settings menu"
        }
        className={styles.settingsButton}
      >
        {isSettingsOpen ? <X size={20} /> : <Settings2 size={20} />}
      </button>

      {isSettingsOpen && (
        <SettingsPanel
          settings={settings}
          onChange={setSettings}
          onDownload={() => {
            setIsSettingsOpen(false);
            setSecondsLeft(CAPTURE_SECONDS);
          }}
        />
      )}

      {secondsLeft !== null && (
        <p aria-live="assertive" className={styles.captureCount}>
          <span key={secondsLeft}>{secondsLeft}</span>
        </p>
      )}

      {snapshot && (
        <ExportPreviewModal
          title="Spiral Snapshot"
          description="Download the current spiral as an image or share it directly."
          fileName={`hypno-spiral-${settings.palette.toLowerCase()}.png`}
          imageSrc={snapshot}
          onClose={() => setSnapshot(null)}
        />
      )}
    </main>
  );
}
