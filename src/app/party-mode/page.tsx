"use client";

import localFont from "next/font/local";
import { useEffect, useEffectEvent, useState } from "react";

import { Bunting } from "./components/bunting";
import { DanceFloor } from "./components/dance-floor";
import { Dock } from "./components/dock";
import { MirrorBallCanvas } from "./components/mirror-ball-canvas";
import { TossedEmojis } from "./components/tossed-emojis";
import { useMusic } from "./hooks/use-music";
import { burst, shower } from "./lib/confetti";
import { THEMES, type ThemeName } from "./lib/themes";
import styles from "./styles.module.css";

const titanOne = localFont({
  src: "../../../public/fonts/titan-one-400-latin.woff2",
  weight: "400",
});

// The music runs at exactly 120 beats per minute.
const BEAT_MS = 500;
const LEVEL_MS = 5000;
const MAX_LEVEL = 3;
const EMOJIS_PER_LEVEL = 10;

const TITLE = "PARTY MODE";
const CAPTIONS = [
  "Click for a party!",
  "Click again to turn it up!",
  "One more!",
  "Maximum party!",
];

export default function PartyMode() {
  // Boosts restart the timer, even when the level stays the same.
  const [party, setParty] = useState({ level: 0, boosts: 0 });
  const [music, setMusic] = useState<"waiting" | "playing" | "failed">(
    "waiting",
  );
  const [themeName, setThemeName] = useState<ThemeName>("Birthday");
  const [isMuted, setIsMuted] = useState(false);
  const [isNonstop, setIsNonstop] = useState(false);

  const { level, boosts } = party;
  const theme = THEMES[themeName];
  const isPartying = level > 0;
  // Waits for the first note, so everything dances on the beat.
  const isDancing = isPartying && music !== "waiting";

  const audioRef = useMusic(isPartying, () => setMusic("failed"));

  useEffect(() => {
    if (party.level === 0 || isNonstop) return;
    const timeout = setTimeout(() => {
      setParty({ ...party, level: party.level - 1 });
      if (party.level === 1) setMusic("waiting");
    }, LEVEL_MS);
    return () => clearTimeout(timeout);
  }, [party, isNonstop]);

  const throwConfetti = useEffectEvent(() => {
    // A hidden tab would save it all up for when the visitor returns.
    if (!document.hidden) shower(level, theme);
  });

  useEffect(() => {
    if (!isPartying) return;
    const interval = setInterval(() => throwConfetti(), BEAT_MS);
    return () => clearInterval(interval);
  }, [isPartying]);

  return (
    <main
      className={`${styles.root} ${titanOne.className}`}
      style={{ "--beat": `${BEAT_MS}ms` } as React.CSSProperties}
      data-theme={themeName}
      data-level={level}
      data-dancing={isDancing || undefined}
      onPointerDown={(event) => {
        if ((event.target as Element).closest("button")) return;
        burst(event.clientX, event.clientY, theme);
      }}
    >
      <audio
        ref={audioRef}
        src="/party-mode/party-music.mp3"
        loop
        muted={isMuted}
        preload="metadata"
        onPlaying={() => setMusic("playing")}
      />

      <div aria-hidden="true" className={styles.glow} />
      <div aria-hidden="true" className={styles.sunburst} />
      <div aria-hidden="true" className={styles.lights}>
        <span />
        <span />
        <span />
      </div>
      <Bunting colors={theme.colors} />
      <MirrorBallCanvas isOn={level === MAX_LEVEL} />
      <DanceFloor colors={theme.colors} />
      {isPartying && (
        <TossedEmojis
          emojis={theme.emojis}
          count={level * EMOJIS_PER_LEVEL}
          onPop={() => setParty({ level, boosts: boosts + 1 })}
        />
      )}

      <h1 aria-label={TITLE} className={styles.title}>
        {TITLE.split("").map((letter, index) => (
          <span key={index} aria-hidden="true">
            {letter}
          </span>
        ))}
      </h1>

      <button
        type="button"
        onClick={(event) => {
          const box = event.currentTarget.getBoundingClientRect();
          burst(box.x + box.width / 2, box.y, theme);
          setParty({
            level: Math.min(level + 1, MAX_LEVEL),
            boosts: boosts + 1,
          });
        }}
        className={styles.celebrate}
      >
        <span>CELEBRATE</span>
      </button>

      <div aria-hidden="true" className={styles.meter}>
        {Array.from({ length: MAX_LEVEL }, (_, index) => (
          <span key={index} data-full={index < level || undefined}>
            <span
              key={boosts}
              style={
                index === level - 1 && !isNonstop
                  ? { animationDuration: `${LEVEL_MS}ms` }
                  : { animation: "none" }
              }
            />
          </span>
        ))}
      </div>

      <p role="status" className={styles.caption}>
        {CAPTIONS[level]}
      </p>

      <Dock
        theme={themeName}
        onThemeChange={setThemeName}
        isMuted={isMuted}
        onMutedChange={setIsMuted}
        isNonstop={isNonstop}
        onNonstopChange={setIsNonstop}
      />

      {music === "failed" && (
        <p role="alert" className={styles.error}>
          The music couldn&apos;t play.
        </p>
      )}
    </main>
  );
}
