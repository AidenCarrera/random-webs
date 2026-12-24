import { useId, type RefObject } from "react";

type GuidesProps = {
  /** Follows the pointer; every other marker is a copy of it. */
  markerRef: RefObject<SVGCircleElement | null>;
  segments: number;
  isMirrored: boolean;
  size: number;
  hasPreview: boolean;
  hasLines: boolean;
};

export function Guides({
  markerRef,
  segments,
  isMirrored,
  size,
  hasPreview,
  hasLines,
}: GuidesProps) {
  const id = useId();
  const turns = Array.from(
    { length: segments },
    (_, i) => (i * 360) / segments,
  );

  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 size-full"
    >
      <svg x="50%" y="50%" overflow="visible">
        <defs>
          <circle ref={markerRef} id={id} r={Math.max(1.5, size / 2)} />
        </defs>
        {turns.map((turn) => (
          <g key={turn} transform={`rotate(${turn})`}>
            {hasLines && (
              <line x2="100vmax" stroke="white" strokeOpacity={0.09} />
            )}
            {hasPreview && (
              <g className="fill-white/50 opacity-0 transition-opacity [@media(hover:hover)]:group-hover:opacity-100">
                <use href={`#${id}`} />
                {isMirrored && <use href={`#${id}`} transform="scale(1 -1)" />}
              </g>
            )}
          </g>
        ))}
      </svg>
    </svg>
  );
}
