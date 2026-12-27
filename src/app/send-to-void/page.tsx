"use client";

import { Download, ImagePlus, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { downloadBlob } from "@/lib/canvasExport";
import { isTouchDevice } from "@/lib/touch";

import { VoidCanvas } from "./components/void-canvas";
import { createGif } from "./lib/gif";
import type { Scene } from "./lib/renderer";
import { createSheet, type Sheet } from "./lib/sheet";
import styles from "./styles.module.css";

const MAX_LETTERS = 280;
/** A photo weighs about as much as a long message. */
const PHOTO_WEIGHT = 120;

const START: Scene = {
  center: { x: 0, y: 0 },
  radius: 1,
  time: 0,
  turn: 0,
  tilt: 0.2,
  flare: 0,
  fallSeconds: 0,
  isCalm: false,
};

const header = (
  <header className={styles.header}>
    <h1>Send to the void</h1>
    <p>Shred your frustrations, anger, and thoughts.</p>
  </header>
);

export default function SendToVoid() {
  const sceneRef = useRef<Scene>({ ...START, center: { ...START.center } });
  /** Where the hole was when the message was let go. */
  const sentRef = useRef({ center: START.center, radius: START.radius });
  const messageRef = useRef<HTMLDivElement>(null);
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  const photoRef = useRef<HTMLImageElement>(null);
  const [text, setText] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [isFalling, setIsFalling] = useState(false);
  const [isPhotoBroken, setIsPhotoBroken] = useState(false);
  const [gif, setGif] = useState<"idle" | "making" | "failed">("idle");
  const [hasFailed, setHasFailed] = useState(false);

  const canSend = (text.trim() !== "" || photo !== null) && !isFalling;
  const isGone = sheet !== null && !isFalling;

  // The picture's address holds on to its memory until it's let go.
  useEffect(() => () => URL.revokeObjectURL(photo ?? ""), [photo]);

  const addPhoto = async (files: FileList | null) => {
    const file = [...(files ?? [])].find(({ type }) =>
      type.startsWith("image/"),
    );
    if (!file || isFalling) return;
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.src = url;
    try {
      await image.decode();
      setPhoto(url);
      setIsPhotoBroken(false);
    } catch {
      // Not every browser can open every kind of photo.
      URL.revokeObjectURL(url);
      setIsPhotoBroken(true);
    }
  };

  const send = () => {
    if (!canSend) return;
    const area = messageRef.current!.getBoundingClientRect();
    setSheet(createSheet(area, fieldRef.current!, photoRef.current));
    const { center, radius } = sceneRef.current;
    sentRef.current = { center: { ...center }, radius };
    setIsFalling(true);
    setGif("idle");
    // The keyboard would cover everything on a phone.
    if (isTouchDevice()) fieldRef.current!.blur();
  };

  const finish = () => {
    setIsFalling(false);
    setText("");
    setPhoto(null);
    if (!isTouchDevice()) fieldRef.current!.focus();
  };

  const saveGif = async () => {
    setGif("making");
    try {
      const blob = await createGif(
        { ...sceneRef.current, ...sentRef.current },
        sheet!,
      );
      downloadBlob(blob, "sent-to-the-void.gif");
      setGif("idle");
    } catch (error) {
      console.error("Failed to make a GIF:", error);
      setGif("failed");
    }
  };

  if (hasFailed) {
    return (
      <main className={styles.root}>
        {header}
        <p role="alert" className={styles.error}>
          This browser can&apos;t open the void.
        </p>
      </main>
    );
  }

  return (
    <main
      className={styles.root}
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        // Any file left alone would open in place of the page.
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        void addPhoto(event.dataTransfer.files);
      }}
    >
      {header}

      <VoidCanvas
        sceneRef={sceneRef}
        sheet={sheet}
        weight={isFalling ? 0 : text.length + (photo ? PHOTO_WEIGHT : 0)}
        isBusy={gif === "making"}
        onSwallow={finish}
        onError={() => setHasFailed(true)}
      />

      <form
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault();
          send();
        }}
      >
        <div
          ref={messageRef}
          className={styles.message}
          data-falling={isFalling || undefined}
        >
          {photo && (
            <div className={styles.photo}>
              {/* A local file: next/image has nothing to optimize. */}
              {/* oxlint-disable-next-line nextjs/no-img-element */}
              <img ref={photoRef} src={photo} alt="Your attachment" />
              <button
                type="button"
                aria-label="Keep the photo"
                onClick={() => setPhoto(null)}
              >
                <X aria-hidden="true" />
              </button>
            </div>
          )}
          <textarea
            ref={fieldRef}
            aria-label="Your message"
            placeholder="Enter your frustration..."
            value={text}
            rows={photo ? 1 : 3}
            maxLength={MAX_LETTERS}
            readOnly={isFalling}
            onChange={(event) => setText(event.target.value)}
            onPaste={(event) => {
              const { types, files } = event.clipboardData;
              // Spreadsheets add a picture to the text they copy.
              const isPicture =
                files.length > 0 && !types.includes("text/plain");
              if (!isPicture) return;
              event.preventDefault();
              void addPhoto(files);
            }}
            onKeyDown={(event) => {
              // Enter also confirms Japanese or Chinese words. Safari only
              // gives that away with an old key code.
              const isComposing =
                event.nativeEvent.isComposing || event.keyCode === 229;
              const isSending =
                event.key === "Enter" && !event.shiftKey && !isComposing;
              if (!isSending) return;
              event.preventDefault();
              send();
            }}
          />
        </div>

        <div className={styles.actions}>
          <label title="Add a photo">
            <input
              type="file"
              accept="image/*"
              aria-label="Add a photo"
              disabled={isFalling}
              onChange={(event) => {
                void addPhoto(event.target.files);
                // Picking the same one again should work too.
                event.target.value = "";
              }}
            />
            <ImagePlus aria-hidden="true" />
          </label>
          <button type="submit" disabled={!canSend} className={styles.send}>
            {isFalling ? "Shredding..." : "Shred forever"}
          </button>
        </div>

        <div role="status" className={styles.after}>
          {isGone ? (
            <>
              Message shredded.
              <button
                type="button"
                disabled={gif === "making"}
                onClick={saveGif}
              >
                <Download aria-hidden="true" />
                {gif === "making"
                  ? "Making a GIF…"
                  : gif === "failed"
                    ? "That didn't work. Try again?"
                    : "Save a GIF of it"}
              </button>
            </>
          ) : isPhotoBroken ? (
            "That photo can't be opened here."
          ) : (
            "Submissions are sent to the void and deleted forever."
          )}
        </div>
      </form>
    </main>
  );
}
