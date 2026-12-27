"use client";

import { Pause, Play, SkipBack, Volume2, VolumeX, X } from "lucide-react";
import localFont from "next/font/local";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { isTypingTarget } from "@/lib/keyboard";

import { Shapes } from "./components/shapes";
import { Stage } from "./components/stage";
import { Tempo } from "./components/tempo";
import { ViewIcon } from "./components/view-icon";
import { useTapTempo } from "./hooks/use-tap-tempo";
import { Metronome } from "./lib/metronome";
import { BPM, createLayer, getRhythm, type Layer } from "./lib/rhythms";
import { SOUND_NAMES, type SoundName } from "./lib/sounds";
import { VIEWS, type View } from "./lib/views";
import styles from "./styles.module.css";

const jost = localFont({
  src: "../../../public/fonts/jost-variable-latin.woff2",
  weight: "100 900",
});

/** Releases focus after a click, so the space bar plays and pauses again. */
function blurAfterClick(event: React.MouseEvent) {
  const isMouseClick = event.detail > 0;
  if (isMouseClick && event.target instanceof Element) {
    event.target.closest<HTMLElement>("button, [type='range']")?.blur();
  }
}

export default function PolyrhythmVisualizer() {
  const shapesRef = useRef<HTMLDivElement>(null);
  const [metronome] = useState(() => new Metronome());
  const [layers, setLayers] = useState([createLayer(3), createLayer(4)]);
  const [bpm, setBpm] = useState(90);
  const [sound, setSound] = useState<SoundName>("Click");
  const [view, setView] = useState<View>("Circle");
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isHintOpen, setIsHintOpen] = useState(true);

  useEffect(() => {
    metronome.setPattern({ layers, bpm, sound, isMuted });
  }, [metronome, layers, bpm, sound, isMuted]);

  useEffect(() => () => metronome.close(), [metronome]);

  const togglePlaying = () => {
    if (isPlaying) metronome.pause();
    else metronome.play();
    setIsPlaying(!isPlaying);
  };

  const changeBpm = (next: number) =>
    setBpm(Math.round(Math.min(BPM.max, Math.max(BPM.min, next))));

  const tap = useTapTempo(changeBpm);

  const toggleRhythm = (count: number) => {
    const others = layers.filter((layer) => layer.count !== count);
    // The last one stays, or there would be nothing left to see.
    if (others.length === 0) return;
    setLayers(
      others.length < layers.length
        ? others
        : [...layers, createLayer(count)].sort((a, b) => a.count - b.count),
    );
  };

  const toggleBeat = (count: number, beat: number) =>
    setLayers(
      layers.map((layer): Layer =>
        layer.count === count
          ? {
              count,
              beats: layer.beats.map((isOn, i) => (i === beat ? !isOn : isOn)),
            }
          : layer,
      ),
    );

  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
    if (isTypingTarget(event.target)) return;

    const key = event.key.toLowerCase();
    if (key === " " && !(event.target instanceof HTMLButtonElement)) {
      event.preventDefault();
      togglePlaying();
    } else if (key === "m") setIsMuted(!isMuted);
    else if (key === "r") metronome.restart();
    else if (key === "t") tap();
    else if (key >= "1" && key <= "9") toggleRhythm(Number(key));
  });

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <main
      className={`${jost.className} ${styles.root}`}
      onClick={blurAfterClick}
    >
      <header className={styles.header}>
        <div>
          <h1>Polyrhythm Visualizer</h1>
          <p
            className={styles.ratio}
            data-long={layers.length > 4 || undefined}
          >
            {layers.map(({ count }) => (
              <span key={count} style={{ color: getRhythm(count).color }}>
                {count}
              </span>
            ))}
          </p>
        </div>
        <div role="group" aria-label="View" className={styles.views}>
          {VIEWS.map((name) => (
            <button
              key={name}
              type="button"
              title={name}
              aria-pressed={name === view}
              onClick={() => setView(name)}
            >
              <ViewIcon view={name} />
              {name}
            </button>
          ))}
        </div>
      </header>

      <Stage
        metronome={metronome}
        shapesRef={shapesRef}
        layers={layers}
        bpm={bpm}
        view={view}
        onBeatToggle={toggleBeat}
      />

      <footer className={styles.dock}>
        {isHintOpen && (
          <div className={styles.hint}>
            <p>Add shapes to layer rhythms. Tap a beat to silence it.</p>
            <button
              type="button"
              aria-label="Close hint"
              onClick={() => setIsHintOpen(false)}
            >
              <X aria-hidden="true" />
            </button>
          </div>
        )}

        <Shapes shapesRef={shapesRef} layers={layers} onToggle={toggleRhythm} />

        <div className={styles.controls}>
          <div className={styles.transport}>
            <button
              type="button"
              title="Back to the first beat (R)"
              aria-label="Restart"
              onClick={() => metronome.restart()}
            >
              <SkipBack aria-hidden="true" />
            </button>
            <button
              type="button"
              title="Space"
              aria-label={isPlaying ? "Pause" : "Play"}
              onClick={togglePlaying}
              className={styles.play}
            >
              {isPlaying ? (
                <Pause aria-hidden="true" />
              ) : (
                <Play aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              title="M"
              aria-label={isMuted ? "Unmute" : "Mute"}
              onClick={() => setIsMuted(!isMuted)}
            >
              {isMuted ? (
                <VolumeX aria-hidden="true" />
              ) : (
                <Volume2 aria-hidden="true" />
              )}
            </button>
          </div>

          <Tempo bpm={bpm} onChange={changeBpm} onTap={tap} />

          <div role="group" aria-label="Sound" className={styles.sounds}>
            {SOUND_NAMES.map((name) => (
              <button
                key={name}
                type="button"
                aria-pressed={name === sound}
                onClick={() => setSound(name)}
              >
                {name}
              </button>
            ))}
          </div>
        </div>
      </footer>
    </main>
  );
}
