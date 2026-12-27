"use client";

import localFont from "next/font/local";
import { useEffect, useState } from "react";

import { EncodedSignal } from "./components/encoded-signal";
import { Knob } from "./components/knob";
import { MorseSheet } from "./components/morse-sheet";
import { SignalTrace } from "./components/signal-trace";
import { useKeyer } from "./hooks/use-keyer";
import { usePlayback } from "./hooks/use-playback";
import { Beeper } from "./lib/beeper";
import { getUnitSeconds } from "./lib/morse";
import styles from "./styles.module.css";

const courierPrime = localFont({
  src: "../../../public/fonts/courier-prime-700-normal-latin.woff2",
  weight: "700",
});

const MAX_LENGTH = 200;
const SPEED_RANGE = { min: 5, max: 25, step: 1 };
const PITCH_RANGE = { min: 300, max: 1000, step: 20 };

/** Releases focus after a click, so the space bar works the key again. */
function blurAfterClick(event: React.MouseEvent) {
  const isMouseClick = event.detail > 0;
  if (isMouseClick && event.target instanceof Element) {
    event.target.closest("button")?.blur();
  }
}

export default function MorseTelegraph() {
  const [beeper] = useState(() => new Beeper());
  const [text, setText] = useState("");
  const [speed, setSpeed] = useState(12);
  const [pitch, setPitch] = useState(600);
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const unitSeconds = getUnitSeconds(speed);

  const message = usePlayback(beeper, unitSeconds);
  // Letters played from the sheet leave the message alone.
  const sample = usePlayback(beeper, unitSeconds);

  useEffect(() => () => beeper.close(), [beeper]);

  const stop = () => {
    message.stop();
    sample.stop();
  };

  const write = (next: string) => {
    stop();
    setText(next.slice(0, MAX_LENGTH));
  };

  const keyer = useKeyer({
    beeper,
    unitSeconds,
    onPress: stop,
    onLetter: (letter) => {
      if (letter) write(text + letter);
    },
    onWordPause: () => {
      if (text && !text.endsWith(" ")) write(`${text} `);
    },
  });

  const isOn = keyer.isPressed || message.isOn || sample.isOn;

  const toggleTransmission = () => {
    stop();
    if (!message.isPlaying) message.play(text);
  };

  return (
    <main
      className={`${courierPrime.className} ${styles.room}`}
      onClick={blurAfterClick}
    >
      <div className={styles.machine} data-on={isOn || undefined}>
        <h1 className="sr-only">Telegraph</h1>

        <label htmlFor="message" className={styles.inputLabel}>
          Input message
        </label>
        {text && (
          <button
            type="button"
            onClick={() => write("")}
            className={styles.clear}
          >
            Clear
          </button>
        )}
        <textarea
          id="message"
          value={text}
          onChange={(event) => write(event.target.value)}
          maxLength={MAX_LENGTH}
          placeholder="Type message here"
          spellCheck={false}
          className={styles.paper}
        />

        <span aria-hidden="true" className={styles.signalLabel}>
          Encoded signal
        </span>
        <EncodedSignal
          text={text}
          marks={keyer.marks}
          playingIndex={
            message.isPlaying ? (message.tone?.character ?? -1) : null
          }
        />
        <SignalTrace isOn={isOn} />

        <Knob
          label="Speed"
          value={speed}
          unit="wpm"
          range={SPEED_RANGE}
          onChange={setSpeed}
          className={styles.speed}
        />
        <Knob
          label="Pitch"
          value={pitch}
          unit="Hz"
          range={PITCH_RANGE}
          onChange={(next) => {
            setPitch(next);
            beeper.setPitch(next);
          }}
          className={styles.pitch}
        />

        <button
          type="button"
          onClick={toggleTransmission}
          disabled={!text.trim()}
          className={styles.transmit}
        >
          {message.isPlaying ? "Stop" : "Transmit"}
        </button>
        <button
          type="button"
          onClick={() => setIsSheetOpen(!isSheetOpen)}
          aria-expanded={isSheetOpen}
          className={styles.sheetButton}
        >
          Morse sheet
        </button>

        <button
          type="button"
          aria-label="Morse key"
          title="Tap for a dot, hold for a dash, or use the space bar"
          data-morse-key
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            keyer.press();
          }}
          onPointerUp={keyer.release}
          onPointerCancel={keyer.release}
          onContextMenu={(event) => event.preventDefault()}
          className={styles.key}
        >
          Tap
        </button>
      </div>

      {isSheetOpen && (
        <MorseSheet
          current={message.letter ?? sample.letter}
          onPick={(character) => {
            stop();
            sample.play(character);
          }}
          onClose={() => setIsSheetOpen(false)}
        />
      )}
    </main>
  );
}
