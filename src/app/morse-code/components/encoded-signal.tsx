import { Fragment, useEffect, useRef } from "react";

import { encodeMorse } from "../lib/morse";
import styles from "../styles.module.css";

type EncodedSignalProps = {
  text: string;
  /** Marks keyed so far for the next letter. */
  marks: string;
  /** Position of the letter that is sounding, or null when nothing plays. */
  playingIndex: number | null;
};

export function EncodedSignal({
  text,
  marks,
  playingIndex,
}: EncodedSignalProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const display = ref.current!;
    const current = display.querySelector<HTMLElement>("[data-current]");
    display.scrollTo({
      top: current
        ? current.offsetTop - display.clientHeight / 2
        : display.scrollHeight,
      behavior: "smooth",
    });
  }, [text, marks, playingIndex]);

  return (
    <div
      ref={ref}
      role="region"
      aria-label="Encoded signal"
      className={styles.display}
    >
      {[...text].map((letter, index) => (
        <Fragment key={index}>
          <span
            data-current={index === playingIndex || undefined}
            data-waiting={
              (playingIndex !== null && index > playingIndex) || undefined
            }
          >
            {encodeMorse(letter)}
          </span>{" "}
        </Fragment>
      ))}
      {marks}
      {!text && !marks && <span data-waiting>Awaiting input</span>}
    </div>
  );
}
