"use client";

import { Camera, CameraOff, Copy, Download, Upload } from "lucide-react";
import localFont from "next/font/local";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { ExportPreviewModal } from "@/components/ExportPreviewModal";

import { Controls } from "./components/controls";
import { Screen } from "./components/screen";
import { usePicture } from "./hooks/use-picture";
import { DEFAULT_SETTINGS, getGrid } from "./lib/ascii";
import type { AsciiScreen } from "./lib/ascii-screen";
import styles from "./styles.module.css";

const vt323 = localFont({
  src: "../../../public/fonts/vt323-400-latin.woff2",
  weight: "400",
});

const NOTICE_MS = 2500;

export default function AsciiVision() {
  const screenRef = useRef<AsciiScreen>(null);
  // Stands in for the screen until it is measured.
  const [stage, setStage] = useState({ width: 800, height: 500 });
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  // Null picks a detail that suits the size of the picture.
  const [chosenColumns, setChosenColumns] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [exportedImage, setExportedImage] = useState<string | null>(null);
  const { picture, openFile, openCamera, close } = usePicture(setNotice);

  const isCameraOn = picture?.kind === "camera";
  const aspect = picture?.aspect ?? stage.width / stage.height;
  const grid = getGrid(stage, aspect, chosenColumns);

  useEffect(() => {
    if (!notice) return;
    const timeout = setTimeout(() => setNotice(null), NOTICE_MS);
    return () => clearTimeout(timeout);
  }, [notice]);

  const handlePaste = useEffectEvent((event: ClipboardEvent) => {
    const file = event.clipboardData?.files[0];
    if (file) void openFile(file);
  });

  useEffect(() => {
    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, []);

  const copyText = async () => {
    try {
      await navigator.clipboard.writeText(screenRef.current?.toText() ?? "");
      setNotice("Copied as text");
    } catch {
      setNotice("Copy failed");
    }
  };

  return (
    <>
      <main
        className={`${vt323.className} ${styles.root}`}
        style={{ "--ink": settings.color } as React.CSSProperties}
      >
        <header className={styles.header}>
          <h1>ASCII_VISION</h1>
        </header>

        <div className={styles.monitor}>
          <Screen
            screenRef={screenRef}
            picture={picture}
            settings={settings}
            grid={grid}
            onStageResize={setStage}
            onDropFile={openFile}
            onError={setNotice}
          >
            <p role="status" className={styles.message}>
              {notice ?? (picture ? null : "Drop, paste, or upload a picture")}
            </p>
          </Screen>

          <div className={styles.controls}>
            <Controls
              settings={settings}
              columns={grid.columns}
              onChange={(changes) => setSettings({ ...settings, ...changes })}
              onColumnsChange={setChosenColumns}
            />

            <div className={styles.actions}>
              <label className={styles.button} data-primary>
                <Upload aria-hidden="true" />
                Upload
                <input
                  type="file"
                  accept="image/*,video/*"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) void openFile(file);
                    event.target.value = "";
                  }}
                  className="sr-only"
                />
              </label>
              <button
                type="button"
                onClick={isCameraOn ? close : openCamera}
                className={styles.button}
                data-primary
              >
                {isCameraOn ? (
                  <CameraOff aria-hidden="true" />
                ) : (
                  <Camera aria-hidden="true" />
                )}
                {isCameraOn ? "Stop" : "Camera"}
              </button>
              <button
                type="button"
                onClick={copyText}
                aria-label="Copy as text"
                title="Copy as text"
                className={styles.button}
              >
                <Copy aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setExportedImage(screenRef.current?.toPng() ?? null)
                }
                aria-label="Download PNG"
                title="Download PNG"
                className={styles.button}
              >
                <Download aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </main>
      {exportedImage && (
        <ExportPreviewModal
          description="Preview your ASCII art, then download the PNG or share it here."
          fileName={`ascii-vision-${grid.columns}x${grid.rows}.png`}
          imageAlt="ASCII export preview"
          imageSrc={exportedImage}
          onClose={() => setExportedImage(null)}
          shareHeading="Share your capture"
          title="ASCII snapshot"
        />
      )}
    </>
  );
}
