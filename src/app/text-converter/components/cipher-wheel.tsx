import { useRef } from "react";

import styles from "../styles.module.css";

const ALPHABET = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"];
const STEP_DEGREES = 360 / ALPHABET.length;
const OUTER_RADIUS = 88;
const INNER_RADIUS = 66;

type CipherWheelProps = {
  /** Keeps counting past a full turn, so the wheel never spins back. */
  shift: number;
  onChange: (shift: number) => void;
};

const getAngle = ({ currentTarget, clientX, clientY }: React.PointerEvent) => {
  const { x, y, width, height } = currentTarget.getBoundingClientRect();
  const radians = Math.atan2(clientY - y - height / 2, clientX - x - width / 2);
  return (radians * 180) / Math.PI;
};

function Ring({ radius }: { radius: number }) {
  return ALPHABET.map((letter, index) => (
    <text
      key={letter}
      y={-radius}
      transform={`rotate(${index * STEP_DEGREES})`}
    >
      {letter}
    </text>
  ));
}

/** Letters on the outside turn into the ones they line up with inside. */
export function CipherWheel({ shift, onChange }: CipherWheelProps) {
  const drag = useRef<{ id: number; angle: number; shift: number }>(null);
  const amount =
    ((shift % ALPHABET.length) + ALPHABET.length) % ALPHABET.length;

  return (
    <div className={styles.wheel}>
      <svg
        aria-hidden="true"
        viewBox="-100 -100 200 200"
        onPointerDown={(event) => {
          // One finger at a time.
          if (drag.current) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = { id: event.pointerId, angle: getAngle(event), shift };
        }}
        onPointerMove={(event) => {
          if (drag.current?.id !== event.pointerId) return;
          const angle = getAngle(event);
          // The short way around, also where the angle jumps from 180 to -180.
          const turned = ((angle - drag.current.angle + 540) % 360) - 180;
          const next = drag.current.shift - turned / STEP_DEGREES;
          drag.current = { ...drag.current, angle, shift: next };
          onChange(Math.round(next));
        }}
        onLostPointerCapture={(event) => {
          if (drag.current?.id === event.pointerId) drag.current = null;
        }}
      >
        <circle r="99" />
        <Ring radius={OUTER_RADIUS} />
        <g style={{ rotate: `${-shift * STEP_DEGREES}deg` }}>
          <circle r="78" />
          <Ring radius={INNER_RADIUS} />
        </g>
        <circle r="54" />
        <text y="-4">+{amount}</text>
        <text y="18">{amount === 13 ? "ROT13" : ""}</text>
      </svg>
      <input
        type="range"
        aria-label="Letter shift"
        min={0}
        max={ALPHABET.length - 1}
        value={amount}
        onChange={(event) =>
          onChange(shift + event.target.valueAsNumber - amount)
        }
        className="sr-only"
      />
    </div>
  );
}
