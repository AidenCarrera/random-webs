"use client";

import { useRef, useState } from "react";

import { useIsTouchDevice } from "@/lib/touch";

import { BallCanvas } from "./components/ball-canvas";
import { requestMotionAccess, usePhoneShake } from "./hooks/use-phone-shake";
import { BALLS } from "./lib/balls";
import type { MagicBall } from "./lib/magic-ball";
import styles from "./styles.module.css";

export default function MagicEightBall() {
  const magicBallRef = useRef<MagicBall>(null);
  const rackRef = useRef<HTMLDivElement>(null);
  const [picked, setPicked] = useState(0);
  const [question, setQuestion] = useState("");
  /** Which side of the die came up. */
  const [side, setSide] = useState<number | null>(null);
  const [status, setStatus] = useState<"idle" | "asking" | "answered">("idle");
  const [motion, setMotion] = useState<"off" | "on" | "blocked">("off");
  const [hasFailed, setHasFailed] = useState(false);
  const isTouchDevice = useIsTouchDevice();
  const ball = BALLS[picked];

  const ask = (isShaken = false) => {
    if (status === "asking") return;
    let next: number;
    do next = Math.floor(Math.random() * ball.answers.length);
    while (next === side);
    setSide(next);
    if (hasFailed) {
      setStatus("answered");
      return;
    }
    setStatus("asking");
    magicBallRef.current?.ask(next, isShaken);
  };

  const pickBall = (index: number) => {
    if (index === picked) return;
    setPicked(index);
    setSide(null);
    setStatus("idle");
    magicBallRef.current?.changeTo(index);
  };

  usePhoneShake(motion === "on", () => ask());

  const answer =
    status === "answered" && side !== null ? ball.answers[side] : "";

  return (
    <main className={styles.root}>
      <BallCanvas
        magicBallRef={magicBallRef}
        rackRef={rackRef}
        onAsk={ask}
        onSettled={() => setStatus("answered")}
        onError={() => setHasFailed(true)}
      />

      <h1 className={styles.title}>Magic {ball.word} Ball</h1>
      {/* The answer is a picture on the die, so this says it out loud. */}
      <p role="status" className={hasFailed ? styles.plainAnswer : "sr-only"}>
        {answer}
      </p>

      <div className={styles.controls}>
        <div
          ref={rackRef}
          role="group"
          aria-label="Ball"
          className={styles.rack}
        >
          {BALLS.map(({ number, mood }, index) => (
            <button
              key={number}
              type="button"
              aria-pressed={index === picked}
              onClick={() => pickBall(index)}
            >
              {/* The canvas draws the ball here. */}
              <span aria-hidden="true" />
              {mood}
            </button>
          ))}
        </div>

        <form
          onSubmit={(event) => {
            event.preventDefault();
            ask();
          }}
        >
          <input
            value={question}
            onChange={(event) => {
              setQuestion(event.target.value);
              if (status !== "answered") return;
              setStatus("idle");
              magicBallRef.current?.putDown();
            }}
            placeholder="Ask a question"
            aria-label="Your question"
            maxLength={120}
            autoComplete="off"
          />
          <button type="submit">Shake</button>
        </form>
      </div>

      {isTouchDevice && motion !== "on" && (
        <button
          type="button"
          className={styles.motion}
          onClick={async () =>
            setMotion((await requestMotionAccess()) ? "on" : "blocked")
          }
        >
          {motion === "off" ? "Shake my phone" : "No motion access"}
        </button>
      )}
    </main>
  );
}
