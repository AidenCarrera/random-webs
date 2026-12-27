import { LAYOUTS, type View } from "../lib/views";

const STEPS = 48;
const TRACKS = [
  { count: 3, index: 0, total: 2 },
  { count: 4, index: 1, total: 2 },
];
const STAGE = { halfWidth: 1.05, position: 0.6, turn: 0.5, tilt: 0.5 };

/** Three against four, laid out the way the view would. */
export function ViewIcon({ view }: { view: View }) {
  const toPoint = (track: (typeof TRACKS)[number], time: number) => {
    const { x, y } = LAYOUTS[view](track, time, STAGE);
    return `${(x * 10).toFixed(1)} ${(y * 10).toFixed(1)}`;
  };

  const lines = TRACKS.map((track) => {
    const points = Array.from({ length: STEPS }, (_, step) =>
      toPoint(track, step / STEPS),
    );
    return `M${points.join("L")}${view === "Timeline" ? "" : "z"}`;
  });
  const beats = TRACKS.flatMap((track) =>
    Array.from(
      { length: track.count },
      (_, beat) => `M${toPoint(track, beat / track.count)}h0`,
    ),
  );

  return (
    <svg aria-hidden="true" viewBox="-12 -12 24 24">
      <path d={lines.join("")} opacity="0.5" />
      <path d={beats.join("")} strokeWidth="4" />
    </svg>
  );
}
