"use client";

import { Clapperboard, Download } from "lucide-react";
import localFont from "next/font/local";
import { useState } from "react";

import { ExportPreviewModal } from "@/components/ExportPreviewModal";
import { downloadBlob } from "@/lib/canvasExport";

import {
  AnimationPanel,
  type Ghosts,
  type Playback,
} from "./components/animation-panel";
import { PalettePanel } from "./components/palette-panel";
import { PaperSettings, type Reference } from "./components/paper-settings";
import { PixelCanvas } from "./components/pixel-canvas";
import { PixelLogo } from "./components/pixel-logo";
import { ToolPanel } from "./components/tool-panel";
import { useDrawing } from "./hooks/use-drawing";
import { useShortcuts } from "./hooks/use-shortcuts";
import { drawingStore } from "./lib/drawing";
import {
  bounce,
  createGrid,
  EMPTY,
  isSameGrid,
  resize,
  SIZES,
  type Grid,
} from "./lib/grid";
import { PALETTES } from "./lib/palettes";
import { isDark } from "./lib/papers";
import { createGif, createPng } from "./lib/picture";
import type { Tool } from "./lib/tools";
import styles from "./styles.module.css";

const pixelify = localFont({
  src: "../../../public/fonts/pixelify-sans-variable-latin.woff2",
  weight: "400 700",
});

export default function PixelArt() {
  const { present: drawing } = useDrawing();
  const [tool, setTool] = useState<Tool>("draw");
  const [color, setColor] = useState(PALETTES.Classic[0]);
  const [isMirrored, setIsMirrored] = useState(false);
  const [hasLines, setHasLines] = useState(true);
  const [framesPerSecond, setFramesPerSecond] = useState(4);
  const [ghosts, setGhosts] = useState<Ghosts>("Before");
  const [playback, setPlayback] = useState<Playback>("Loop");
  const [reference, setReference] = useState<Reference | null>(null);
  const [preview, setPreview] = useState<string | null>(null);

  const { size, frames, current, paper } = drawing;
  const grid = frames[current];
  const played = playback === "Bounce" ? bounce(frames) : frames;
  const fileName = `pixel-art-${size}x${size}`;

  const setGrid = (next: Grid) => {
    if (isSameGrid(grid, next)) return;
    drawingStore.update({ frames: frames.with(current, next) });
  };
  const toggleMirror = () => setIsMirrored(!isMirrored);
  const toggleLines = () => setHasLines(!hasLines);

  const chooseColor = (next: string) => {
    // Painting with the paper is the same as erasing.
    if (next === EMPTY) return setTool("erase");
    setColor(next);
    if (tool !== "fill") setTool("draw");
  };

  useShortcuts(preview === null, {
    d: () => setTool("draw"),
    e: () => setTool("erase"),
    f: () => setTool("fill"),
    p: () => setTool("pick"),
    m: toggleMirror,
    g: toggleLines,
  });

  return (
    <main
      className={`${pixelify.className} ${styles.root}`}
      data-dark={isDark(paper) || undefined}
      style={{ "--paper": paper || "initial" } as React.CSSProperties}
    >
      <header className={`${styles.panel} ${styles.header}`}>
        <PixelLogo className={styles.logo} />
        <h1>Pixel Studio {size}</h1>
        <div role="group" aria-label="Canvas size" className={styles.sizes}>
          {SIZES.map((option) => (
            <button
              key={option}
              type="button"
              aria-label={`${option}x${option}`}
              aria-pressed={option === size}
              onClick={() => {
                if (option === size) return;
                drawingStore.update({
                  size: option,
                  frames: frames.map((frame) => resize(frame, size, option)),
                });
              }}
            >
              {option}
              <span>x{option}</span>
            </button>
          ))}
        </div>
        <div className={styles.save}>
          {frames.length > 1 && (
            <button
              type="button"
              onClick={async () =>
                downloadBlob(
                  await createGif(played, framesPerSecond, paper),
                  `${fileName}.gif`,
                )
              }
            >
              <Clapperboard aria-hidden="true" />
              <span>Save</span> GIF
            </button>
          )}
          <button
            type="button"
            onClick={async () => setPreview(await createPng(grid, paper))}
          >
            <Download aria-hidden="true" />
            <span>Save</span> PNG
          </button>
        </div>
      </header>

      <div className={`${styles.panel} ${styles.stage}`}>
        <PixelCanvas
          grid={grid}
          size={size}
          before={ghosts === "Off" ? undefined : frames[current - 1]}
          after={ghosts === "Both" ? frames[current + 1] : undefined}
          reference={reference}
          tool={tool}
          color={color}
          isMirrored={isMirrored}
          hasLines={hasLines}
          onChange={setGrid}
          onPick={chooseColor}
        />
      </div>

      <ToolPanel
        tool={tool}
        onToolChange={setTool}
        isMirrored={isMirrored}
        onMirror={toggleMirror}
        hasLines={hasLines}
        onToggleLines={toggleLines}
        onClear={() => setGrid(createGrid(size))}
      >
        <PaperSettings
          paper={paper}
          reference={reference}
          onReferenceChange={setReference}
        />
      </ToolPanel>
      <div className={styles.side}>
        <PalettePanel color={color} onChange={chooseColor} />
        <AnimationPanel
          drawing={drawing}
          played={played}
          framesPerSecond={framesPerSecond}
          onSpeedChange={setFramesPerSecond}
          ghosts={ghosts}
          onGhostsChange={setGhosts}
          playback={playback}
          onPlaybackChange={setPlayback}
        />
      </div>

      {preview && (
        <ExportPreviewModal
          title="Pixel Art Snapshot"
          description="Download the current pixel art as an image or share it directly."
          fileName={`${fileName}.png`}
          imageAlt="Pixel art export preview"
          imageSrc={preview}
          onClose={() => {
            URL.revokeObjectURL(preview);
            setPreview(null);
          }}
          pixelatedPreview
          shareHeading="Share with friends"
        />
      )}
    </main>
  );
}
