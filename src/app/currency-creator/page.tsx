"use client";

import localFont from "next/font/local";
import { useRef, useState } from "react";

import { ExportPreviewModal } from "@/components/ExportPreviewModal";

import { Blank } from "./components/blank";
import { NoteCanvas } from "./components/note-canvas";
import { PatternSliders } from "./components/pattern-sliders";
import { PhotoFrame } from "./components/photo-frame";
import { useFaceMap, type Photo } from "./hooks/use-face-map";
import { useNote } from "./hooks/use-note";
import { FIRST_CROP } from "./lib/face";
import { INKS } from "./lib/inks";
import {
  createPattern,
  FACES,
  getAmount,
  getBank,
  MAX_LENGTHS,
  MAX_VALUE,
  type Face,
} from "./lib/note";
import type { NoteScene } from "./lib/note-scene";
import styles from "./styles.module.css";

const diplomata = localFont({
  src: "../../../public/fonts/diplomata-400-latin.woff2",
  weight: "400",
});
const chonburi = localFont({
  src: "../../../public/fonts/chonburi-400-latin.woff2",
  weight: "400",
});

const FONTS = {
  display: diplomata.style.fontFamily,
  text: chonburi.style.fontFamily,
};

const NAMES: Record<Face, string> = {
  owl: "an owl",
  fox: "a fox",
  cow: "a cow",
  cat: "a cat",
  duck: "a duck",
};

export default function CurrencyCreator() {
  const [note, setNote, writeAddress] = useNote();
  const sceneRef = useRef<NoteScene>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [isUv, setIsUv] = useState(false);
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [message, setMessage] = useState("");
  const [picture, setPicture] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const faceMap = useFaceMap(note.face, photo);
  const ink = INKS[note.ink];
  const portrait = photo ? "your photo" : NAMES[note.face];

  const openPhoto = async (file: File | undefined) => {
    if (!file) return;
    try {
      const image = await createImageBitmap(file);
      setPhoto({ image, crop: FIRST_CROP });
      setMessage("");
    } catch {
      setMessage("That file isn't a picture I can open.");
    }
  };

  const savePicture = () => {
    // The preview shares the address, so it has to be up to date.
    writeAddress();
    const canvas = sceneRef.current?.toImage();
    if (!canvas) return;
    // Packing this many fine lines into a PNG takes a moment.
    setIsSaving(true);
    canvas.toBlob((blob) => {
      setIsSaving(false);
      if (blob) setPicture(URL.createObjectURL(blob));
    });
  };

  const closePicture = () => {
    if (picture) URL.revokeObjectURL(picture);
    setPicture(null);
  };

  return (
    <>
      <main
        className={`${chonburi.className} ${styles.root}`}
        data-uv={isUv}
        style={
          { "--page": ink.page, "--dark": ink.dark } as React.CSSProperties
        }
      >
        <h1 className={`${diplomata.className} ${styles.title}`}>
          Currency Creator
        </h1>

        <NoteCanvas
          sceneRef={sceneRef}
          note={note}
          label={`A note for ${getAmount(note)} from ${getBank(note)}, with ${portrait} on it`}
          faceMap={faceMap}
          isUv={isUv}
          fonts={FONTS}
          onError={() =>
            setMessage("This browser can't show the note. It needs WebGL 2.")
          }
        />

        <div className={styles.inspect}>
          <button
            type="button"
            aria-pressed={isUv}
            onClick={() => setIsUv(!isUv)}
          >
            UV lamp
          </button>
          <button type="button" onClick={() => sceneRef.current?.flip()}>
            Flip
          </button>
        </div>

        <div className={styles.desk}>
          {isUv ? (
            <p className={styles.promise}>
              Only this lamp shows the words{" "}
              <Blank
                label="Hidden message"
                value={note.secret}
                placeholder="nothing"
                maxLength={MAX_LENGTHS.secret}
                onChange={(secret) => setNote({ secret })}
              />
            </p>
          ) : (
            <p className={styles.promise}>
              <Blank
                label="Name of the bank"
                value={note.bank}
                placeholder="Nobody"
                maxLength={MAX_LENGTHS.bank}
                onChange={(bank) => setNote({ bank })}
              />{" "}
              <span className={styles.phrase}>
                will pay you{" "}
                <Blank
                  label="Amount"
                  value={String(note.value)}
                  inputMode="numeric"
                  onChange={(text) => {
                    const value = Number(text.replace(/\D/g, ""));
                    if (value <= MAX_VALUE) setNote({ value });
                  }}
                />{" "}
                <Blank
                  label="What it pays"
                  value={note.unit}
                  placeholder="nothings"
                  maxLength={MAX_LENGTHS.unit}
                  onChange={(unit) => setNote({ unit })}
                />
              </span>
            </p>
          )}

          <div className={styles.choices}>
            <div role="group" aria-label="Portrait" className={styles.faces}>
              {FACES.map((face) => (
                <button
                  key={face}
                  type="button"
                  aria-label={face}
                  aria-pressed={!photo && note.face === face}
                  style={{
                    backgroundImage: `url(/currency-creator/${face}.webp)`,
                  }}
                  onClick={() => {
                    setPhoto(null);
                    setNote({ face });
                  }}
                />
              ))}
              <button
                type="button"
                aria-pressed={photo !== null}
                onClick={() => fileRef.current?.click()}
              >
                Your photo
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                hidden
                aria-label="Your photo"
                onChange={(event) => {
                  void openPhoto(event.target.files?.[0]);
                  // Lets the same file be picked again.
                  event.target.value = "";
                }}
              />
            </div>

            <div role="group" aria-label="Ink" className={styles.inks}>
              {INKS.map(({ name, iris }, index) => (
                <button
                  key={name}
                  type="button"
                  aria-label={name}
                  aria-pressed={note.ink === index}
                  style={{
                    backgroundImage: `linear-gradient(90deg, ${iris.join(", ")})`,
                  }}
                  onClick={() => setNote({ ink: index })}
                />
              ))}
            </div>

            <PatternSliders pattern={note} onChange={setNote} />

            <div className={styles.actions}>
              <button type="button" onClick={() => setNote(createPattern())}>
                New pattern
              </button>
              <button type="button" disabled={isSaving} onClick={savePicture}>
                Save or share
              </button>
            </div>
          </div>

          {photo && (
            <PhotoFrame
              photo={photo.image}
              crop={photo.crop}
              onChange={(crop) => setPhoto({ ...photo, crop })}
            />
          )}
          <p role="status" className={styles.message}>
            {message}
          </p>
        </div>
      </main>
      {picture && (
        <ExportPreviewModal
          title="Your banknote"
          description={
            photo
              ? "Both sides, ready to print. Links show an animal instead, because your photo never leaves this device."
              : "Both sides, ready to print. A link opens the note itself, hidden message and all."
          }
          fileName="currency-creator.png"
          imageAlt={`Both sides of a note for ${getAmount(note)}`}
          imageSrc={picture}
          onClose={closePicture}
          socialTitle={`I'm paying you ${getAmount(note)}.`}
        />
      )}
    </>
  );
}
