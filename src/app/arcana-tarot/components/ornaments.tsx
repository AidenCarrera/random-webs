import type { SVGProps } from "react";

import styles from "../styles.module.css";

const GOLD = "#ffd700";

// Rounded so server and browser trig results serialize identically.
const round = (value: number) => Math.round(value * 100) / 100;

function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

const STARS = (() => {
  const random = seeded(78);
  return Array.from({ length: 90 }, (_, index) => ({
    id: index,
    x: random() * 100,
    y: random() * 100,
    r: random() < 0.12 ? 1.6 : 0.55 + random() * 0.6,
    delay: random() * 6,
    duration: 3 + random() * 4,
  }));
})();

/** A deterministic field of softly twinkling stars. */
export function Starfield() {
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 h-full w-full"
      preserveAspectRatio="none"
    >
      {STARS.map((star) => (
        <circle
          key={star.id}
          cx={`${star.x}%`}
          cy={`${star.y}%`}
          r={star.r}
          fill={star.r > 1.2 ? "#fff3b0" : "#e9d5ff"}
          className={styles.star}
          style={
            {
              "--d": `${star.duration}s`,
              animationDelay: `${star.delay}s`,
              opacity: 0.55,
            } as React.CSSProperties
          }
        />
      ))}
    </svg>
  );
}

const NUMERALS = [
  "I",
  "II",
  "III",
  "IV",
  "V",
  "VI",
  "VII",
  "VIII",
  "IX",
  "X",
  "XI",
  "XII",
];

/** A slowly turning astrolabe ring drawn behind the title. */
export function AstrolabeRing(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="-200 -200 400 400" aria-hidden="true" {...props}>
      <g fill="none" stroke={GOLD} strokeWidth="0.6">
        <circle r="196" opacity="0.35" />
        <circle r="184" opacity="0.2" />
        <circle r="150" opacity="0.28" strokeDasharray="1 5" />
        <circle r="118" opacity="0.18" />
        {Array.from({ length: 72 }, (_, index) => {
          const angle = (index / 72) * Math.PI * 2;
          const inner = index % 6 === 0 ? 172 : 180;
          return (
            <line
              key={index}
              x1={round(Math.cos(angle) * inner)}
              y1={round(Math.sin(angle) * inner)}
              x2={round(Math.cos(angle) * 184)}
              y2={round(Math.sin(angle) * 184)}
              opacity="0.4"
            />
          );
        })}
        <polygon
          points={Array.from({ length: 12 }, (_, index) => {
            const angle = (index / 12) * Math.PI * 2 - Math.PI / 2;
            const radius = index % 2 === 0 ? 118 : 92;
            return `${round(Math.cos(angle) * radius)},${round(Math.sin(angle) * radius)}`;
          }).join(" ")}
          opacity="0.18"
        />
      </g>
      <g
        fill={GOLD}
        fontSize="9"
        textAnchor="middle"
        dominantBaseline="middle"
        opacity="0.45"
        style={{ fontFamily: "inherit", letterSpacing: "0.1em" }}
      >
        {NUMERALS.map((numeral, index) => {
          const angle = (index / 12) * Math.PI * 2 - Math.PI / 2;
          return (
            <text
              key={numeral}
              x={round(Math.cos(angle) * 164)}
              y={round(Math.sin(angle) * 164)}
            >
              {numeral}
            </text>
          );
        })}
      </g>
    </svg>
  );
}

/** Small filigree used on the corners of framed panels. */
export function CornerFlourish({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={className}
      fill="none"
      stroke={GOLD}
      strokeWidth="1.2"
    >
      <path d="M2 22 V8 Q2 2 8 2 H22" />
      <path d="M6 22 V10 Q6 6 10 6 H22" opacity="0.5" />
      <circle cx="2" cy="2" r="1.6" fill={GOLD} stroke="none" />
    </svg>
  );
}
