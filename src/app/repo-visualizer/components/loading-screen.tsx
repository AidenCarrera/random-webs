type Point = readonly [x: number, y: number];

const ROOT: Point = [120, 180];
const LEFT: Point = [70, 126];
const MIDDLE: Point = [122, 106];
const RIGHT: Point = [176, 130];
/** In the order they grow, with a color for the files at the end. */
const BRANCHES: [from: Point, to: Point, color: string][] = [
  [ROOT, MIDDLE, "#9ba8bd"],
  [ROOT, LEFT, "#60d394"],
  [ROOT, RIGHT, "#ffad5c"],
  [MIDDLE, [98, 46], "#59a8ff"],
  [RIGHT, [216, 100], "#ff7b9c"],
  [LEFT, [26, 96], "#59a8ff"],
  [MIDDLE, [148, 40], "#c98bff"],
  [LEFT, [60, 68], "#f8d35f"],
  [RIGHT, [178, 74], "#59a8ff"],
];
const FILES = [-2, -1, 0, 1, 2];
const FILE_DISTANCE = 14;

/** Rounded, so servers and browsers agree on every digit. */
const round = (value: number) => Math.round(value * 10) / 10;

function getFile([fromX, fromY]: Point, [x, y]: Point, file: number) {
  const angle = Math.atan2(y - fromY, x - fromX) + file * 0.75;
  return {
    cx: round(x + Math.cos(angle) * FILE_DISTANCE),
    cy: round(y + Math.sin(angle) * FILE_DISTANCE),
  };
}

type LoadingScreenProps = {
  name: string;
  /** From 0 to 1. */
  share: number;
  onCancel?: () => void;
};

/** A small tree that grows along with the progress. */
export function LoadingScreen({ name, share, onCancel }: LoadingScreenProps) {
  const percent = Math.round(share * 100);
  const slash = name.indexOf("/") + 1;

  return (
    <div className="absolute inset-0 grid place-content-center justify-items-center px-6 text-center">
      <svg
        viewBox="0 0 240 200"
        role="progressbar"
        aria-label={`Loading ${name || "the history"}`}
        aria-valuenow={percent}
        className="w-72 max-w-full overflow-visible"
      >
        {BRANCHES.map(([from, to, color], index) => {
          const grown = Math.min(
            1,
            Math.max(0, share * BRANCHES.length - index),
          );
          return (
            <g key={index}>
              <path
                d={`M${from} Q${from[0]} ${(from[1] + to[1]) / 2} ${to}`}
                pathLength={1}
                strokeDasharray="1 1"
                strokeDashoffset={1 - grown}
                className="fill-none stroke-[#8fa3c8] stroke-[1.5] transition-[stroke-dashoffset] duration-500 ease-out"
              />
              {FILES.map((file) => (
                <circle
                  key={file}
                  {...getFile(from, to, file)}
                  r={2.6}
                  fill={color}
                  className={`origin-center transition-[scale] duration-500 ease-out [transform-box:fill-box] ${grown === 1 ? "scale-100" : "scale-0"}`}
                  style={{ transitionDelay: `${(file + 2) * 60}ms` }}
                />
              ))}
              <circle
                cx={to[0]}
                cy={to[1]}
                r={4}
                className={`origin-center fill-[#a9b8da] transition-[scale] duration-300 [transform-box:fill-box] ${grown === 1 ? "scale-100" : "scale-0"}`}
              />
            </g>
          );
        })}
        <circle
          cx={ROOT[0]}
          cy={ROOT[1]}
          r={8}
          className="animate-pulse fill-[#e8efff] drop-shadow-[0_0_12px_#8fb2ff]"
        />
      </svg>

      {name && (
        <p className="mt-6 max-w-full text-xl font-bold tracking-tight wrap-break-word font-stretch-expanded">
          {name.slice(0, slash)}
          <wbr />
          {name.slice(slash)}
        </p>
      )}
      <p className="mt-2 text-(--muted) tabular-nums">
        Reading the history{percent > 0 && `, ${percent}%`}
      </p>
      {onCancel && (
        <button
          type="button"
          onClick={onCancel}
          className="mt-5 rounded-full px-5 py-2.5 text-sm font-medium text-(--pale) transition-colors hover:bg-white/8 hover:text-white"
        >
          Cancel
        </button>
      )}
    </div>
  );
}
