"use client";

import {
  Download,
  Eye,
  EyeOff,
  FlipVertical2,
  Play,
  Redo2,
  Square,
  Trash2,
  Undo2,
} from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { ExportPreviewModal } from "@/components/ExportPreviewModal";

import { BrushPanel } from "./components/brush-panel";
import { DrawingBoard } from "./components/drawing-board";
import { Slider } from "./components/slider";
import { ToolButton } from "./components/tool-button";
import { useHistory } from "./hooks/use-history";
import type { MandalaCanvas } from "./lib/mandala-canvas";
import { toGradient } from "./lib/palettes";
import type { Style } from "./lib/strokes";
import styles from "./styles.module.css";

const DEFAULT_COLOR = "#00ffea";
const DEFAULT_STYLE: Style = {
  brush: "Line",
  colors: [DEFAULT_COLOR],
  size: 2,
  segments: 12,
  isMirrored: false,
};

export default function MandalaMaker() {
  const mandalaRef = useRef<MandalaCanvas>(null);
  const [style, setStyle] = useState(DEFAULT_STYLE);
  const [customColor, setCustomColor] = useState(DEFAULT_COLOR);
  const [hasPreview, setHasPreview] = useState(true);
  const [hasLines, setHasLines] = useState(false);
  const [isSquare, setIsSquare] = useState(false);
  const [isToolbarOpen, setIsToolbarOpen] = useState(true);
  const [isReplaying, setIsReplaying] = useState(false);
  const [exportedImage, setExportedImage] = useState<string | null>(null);
  const history = useHistory();

  const isEmpty = history.strokes.length === 0;
  const changeStyle = (changes: Partial<Style>) =>
    setStyle({ ...style, ...changes });

  const undo = () => {
    if (!history.canUndo) return;
    setIsReplaying(false);
    history.undo();
  };

  const redo = () => {
    if (!history.canRedo) return;
    setIsReplaying(false);
    history.redo();
  };

  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (!event.ctrlKey && !event.metaKey) return;
    const key = event.key.toLowerCase();
    if (key !== "z" && key !== "y") return;

    event.preventDefault();
    if (key === "y" || event.shiftKey) redo();
    else undo();
  });

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const toggleReplay = () => {
    if (isReplaying) mandalaRef.current?.skipReplay();
    else mandalaRef.current?.replay(() => setIsReplaying(false));
    setIsReplaying(!isReplaying);
  };

  return (
    <main className="fixed inset-0 flex items-center justify-center overflow-hidden bg-neutral-950 text-white select-none">
      <DrawingBoard
        mandalaRef={mandalaRef}
        strokes={history.strokes}
        style={style}
        isSquare={isSquare}
        hasPreview={hasPreview}
        hasLines={hasLines}
        onStrokeStart={() => setIsReplaying(false)}
        onStroke={history.addStroke}
      />

      <h1 className={styles.title}>Mandala</h1>

      <div
        className={styles.toolbar}
        data-closed={!isToolbarOpen || undefined}
        inert={!isToolbarOpen}
      >
        <ToolButton
          label="Brush and color"
          popoverTarget="brush-panel"
          className="px-2"
        >
          <span
            className="size-6 rounded-full ring-2 ring-white/20"
            style={{ background: toGradient(style.colors) }}
          />
          <span className="hidden text-sm font-medium sm:inline">
            {style.brush}
          </span>
        </ToolButton>
        <div className={styles.sliders}>
          <Slider
            label="Size"
            value={style.size}
            min={1}
            max={50}
            onChange={(size) => changeStyle({ size })}
          />
          <Slider
            label="Segments"
            value={style.segments}
            min={2}
            max={32}
            onChange={(segments) => changeStyle({ segments })}
          />
        </div>
        <ToolButton
          label="Mirror"
          aria-pressed={style.isMirrored}
          onClick={() => changeStyle({ isMirrored: !style.isMirrored })}
        >
          <FlipVertical2 />
        </ToolButton>
        <div className={styles.divider} />
        <ToolButton label="Undo" onClick={undo} disabled={!history.canUndo}>
          <Undo2 />
        </ToolButton>
        <ToolButton label="Redo" onClick={redo} disabled={!history.canRedo}>
          <Redo2 />
        </ToolButton>
        <ToolButton label="Clear" onClick={history.clear} disabled={isEmpty}>
          <Trash2 />
        </ToolButton>
        <div className={styles.divider} />
        <ToolButton
          label={isReplaying ? "Skip replay" : "Replay"}
          onClick={toggleReplay}
          disabled={isEmpty}
        >
          {isReplaying ? <Square /> : <Play />}
        </ToolButton>
        <ToolButton
          label="Download"
          onClick={() => setExportedImage(mandalaRef.current?.toPng() ?? null)}
        >
          <Download />
        </ToolButton>
        <ToolButton
          label="Hide controls"
          onClick={() => setIsToolbarOpen(false)}
        >
          <EyeOff />
        </ToolButton>
      </div>

      {!isToolbarOpen && (
        <ToolButton
          label="Show controls"
          onClick={() => setIsToolbarOpen(true)}
          className={styles.show}
        >
          <Eye />
        </ToolButton>
      )}

      <BrushPanel
        id="brush-panel"
        style={style}
        customColor={customColor}
        onChange={changeStyle}
        onCustomColor={(color) => {
          setCustomColor(color);
          changeStyle({ colors: [color] });
        }}
      >
        <label className={`${styles.option} ${styles.hoverOption}`}>
          Brush preview
          <input
            type="checkbox"
            checked={hasPreview}
            onChange={() => setHasPreview(!hasPreview)}
          />
        </label>
        <label className={styles.option}>
          Symmetry lines
          <input
            type="checkbox"
            checked={hasLines}
            onChange={() => setHasLines(!hasLines)}
          />
        </label>
        <label className={styles.option}>
          Square canvas
          <input
            type="checkbox"
            checked={isSquare}
            onChange={() => setIsSquare(!isSquare)}
          />
        </label>
      </BrushPanel>

      {exportedImage && (
        <ExportPreviewModal
          description="Download the current mandala as an image or share it directly."
          fileName="mandala.png"
          imageAlt="Mandala export preview"
          imageSrc={exportedImage}
          onClose={() => setExportedImage(null)}
          shareHeading="Share your mandala"
          title="Mandala Snapshot"
        />
      )}
    </main>
  );
}
