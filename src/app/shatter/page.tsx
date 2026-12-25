"use client";

import { Palette, Snail, Volume2, VolumeX, X } from "lucide-react";
import localFont from "next/font/local";
import { useEffect, useEffectEvent, useState } from "react";

import { isTypingTarget } from "@/lib/keyboard";

import { CubeCanvas } from "./components/cube-canvas";
import { ShapeIcon, traceLetter, traceShape } from "./components/shape-icon";
import { SHAPES, type Shape } from "./lib/shapes";
import { createWord, MAX_WORD_LENGTH, WORD_COLORS } from "./lib/word";
import styles from "./styles.module.css";

const martianMono = localFont({
  src: "../../../public/fonts/martian-mono-variable-latin.woff2",
  weight: "100 800",
});

const ICONS = SHAPES.map((shape) => ({ shape, path: traceShape(shape) }));
const LETTER_ICON = traceLetter();
const PALETTES = [...SHAPES.map(({ colors }) => colors), WORD_COLORS];

/** Releases focus after a click, so the space bar drops the cubes again. */
function blurAfterClick(event: React.MouseEvent) {
  const isMouseClick = event.detail > 0;
  if (isMouseClick && event.target instanceof Element) {
    event.target.closest("button")?.blur();
  }
}

export default function Shatter() {
  const [shape, setShape] = useState<Shape>(SHAPES[0]);
  const [colors, setColors] = useState(SHAPES[0].colors);
  const [word, setWord] = useState("HELLO");
  const [isDropped, setIsDropped] = useState(false);
  const [isSlow, setIsSlow] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isHintOpen, setIsHintOpen] = useState(true);
  const [hasFailed, setHasFailed] = useState(false);
  const isWord = !SHAPES.includes(shape);

  const pick = (next: Shape) => {
    setShape(next);
    setIsDropped(false);
    // Another letter keeps the colors that were picked for the word.
    if (!isWord || SHAPES.includes(next)) setColors(next.colors);
  };

  const spell = (text: string) => {
    setWord(text);
    const next = createWord(text, martianMono.style.fontFamily);
    if (next) pick(next);
  };

  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (isTypingTarget(event.target)) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;

    const isOnButton = event.target instanceof HTMLButtonElement;
    if (event.key === " " && !isOnButton) {
      event.preventDefault();
      if (!event.repeat) setIsDropped(!isDropped);
    }
    const numbered = SHAPES[Number(event.key) - 1];
    if (numbered) pick(numbered);
  });

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <main
      className={`${martianMono.className} ${styles.root}`}
      onClick={blurAfterClick}
    >
      {hasFailed ? (
        <p role="alert" className={styles.error}>
          This browser can&apos;t draw the cubes.
        </p>
      ) : (
        <CubeCanvas
          shape={shape}
          colors={colors}
          isDropped={isDropped}
          isSlow={isSlow}
          isMuted={isMuted}
          onError={() => setHasFailed(true)}
        />
      )}

      <header className={styles.header}>
        <h1>Shatter</h1>
        <p>{isDropped ? "Dropped" : shape.name}</p>
      </header>

      <div className={styles.extras}>
        <button
          type="button"
          title="Change colors"
          aria-label="Change colors"
          onClick={() =>
            setColors(
              PALETTES[(PALETTES.indexOf(colors) + 1) % PALETTES.length],
            )
          }
        >
          <Palette aria-hidden="true" />
        </button>
        <button
          type="button"
          title="Slow motion"
          aria-label="Slow motion"
          aria-pressed={isSlow}
          onClick={() => setIsSlow(!isSlow)}
        >
          <Snail aria-hidden="true" />
        </button>
        <button
          type="button"
          title={isMuted ? "Unmute" : "Mute"}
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

      <div className={styles.dock}>
        {isHintOpen && (
          <div className={styles.hint}>
            <p className="pointer-coarse:hidden">
              Sweep to scatter. Hold to charge a blast. Right-drag to orbit.
            </p>
            <p className="hidden pointer-coarse:block">
              Drag to scatter. Hold to charge a blast. Two fingers to orbit.
            </p>
            <button
              type="button"
              aria-label="Close hint"
              onClick={() => setIsHintOpen(false)}
            >
              <X aria-hidden="true" />
            </button>
          </div>
        )}

        {isWord && (
          <input
            value={word}
            onChange={(event) => spell(event.target.value)}
            aria-label="Word to spell"
            maxLength={MAX_WORD_LENGTH}
            spellCheck={false}
            autoCorrect="off"
            autoComplete="off"
            autoFocus
            className={styles.word}
          />
        )}

        <div className={styles.controls}>
          <div role="group" aria-label="Shape" className={styles.shapes}>
            {ICONS.map((option) => (
              <button
                key={option.shape.name}
                type="button"
                title={option.shape.name}
                aria-label={option.shape.name}
                aria-pressed={option.shape === shape}
                onClick={() => pick(option.shape)}
              >
                <ShapeIcon
                  path={option.path}
                  colors={option.shape === shape ? colors : option.shape.colors}
                />
              </button>
            ))}
            <button
              type="button"
              title="Spell a word"
              aria-label="Spell a word"
              aria-pressed={isWord}
              onClick={() => spell(word.trim() || "HELLO")}
            >
              <ShapeIcon
                path={LETTER_ICON}
                colors={isWord ? colors : WORD_COLORS}
              />
            </button>
          </div>
          <button
            type="button"
            title="Space"
            onClick={() => setIsDropped(!isDropped)}
            className={styles.drop}
          >
            {isDropped ? "Rebuild" : "Drop"}
          </button>
        </div>
      </div>
    </main>
  );
}
