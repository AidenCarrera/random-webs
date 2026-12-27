"use client";

import localFont from "next/font/local";
import { useState } from "react";

import { Static } from "./components/static";
import { TalkingButton } from "./components/talking-button";
import { STAGES } from "./stages";
import styles from "./styles.module.css";

const courierPrime = localFont({
  src: "../../../public/fonts/courier-prime-700-normal-latin.woff2",
  weight: "700",
});

export default function DontClickMe() {
  const [stage, setStage] = useState(0);
  const [startedAt, setStartedAt] = useState(0);
  /** How long it took, once it's over. */
  const [seconds, setSeconds] = useState<number | null>(null);
  const [flashes, setFlashes] = useState(0);
  const [hasPlayedBefore, setHasPlayedBefore] = useState(false);

  const isOver = seconds !== null;
  const lastStage = STAGES.length - 1;
  const { says, Trick } = STAGES[stage];

  const handleCaught = () => {
    if (stage === lastStage) {
      setSeconds((performance.now() - startedAt) / 1000);
      return;
    }
    if (stage === 0) setStartedAt(performance.now());
    setStage(stage + 1);
    setFlashes(flashes + 1);
  };

  const restart = () => {
    setStage(0);
    setSeconds(null);
    setHasPlayedBefore(true);
  };

  return (
    <main className={`${courierPrime.className} ${styles.page}`}>
      <h1 className="sr-only">Don&apos;t Click Me</h1>

      <div
        className={styles.room}
        style={{ "--anger": stage / lastStage } as React.CSSProperties}
        data-off={isOver || undefined}
      >
        <Static />
        <div aria-hidden="true" className={styles.tension} />
        {stage > 0 && (
          <p aria-live="polite" className={styles.count}>
            {stage}
          </p>
        )}
        {!isOver && (
          <div className={styles.floor}>
            <Trick
              key={stage}
              says={stage === 0 && hasPlayedBefore ? "Not you again" : says}
              onCaught={handleCaught}
              onFooled={() => setFlashes(flashes + 1)}
            />
          </div>
        )}
        {flashes > 0 && (
          <div key={flashes} aria-hidden="true" className={styles.flash} />
        )}
      </div>

      {isOver && (
        <div className={styles.ending}>
          <p>It&apos;s quiet now.</p>
          <p>
            You were told not to {STAGES.length} times. You did it anyway, in{" "}
            {Math.round(seconds)} seconds.
          </p>
          <TalkingButton onClick={restart}>
            Don&apos;t turn it back on
          </TalkingButton>
        </div>
      )}
    </main>
  );
}
