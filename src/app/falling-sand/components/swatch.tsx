import { Material, MATERIALS } from "../lib/materials";
import type { Tool } from "../lib/shelf";

const SIZE = 8;

/** Pictures for things that aren't a pile of grains. */
const PICTURES: Partial<
  Record<Tool, { rows: string[]; colors: Record<string, string> }>
> = {
  [Material.FISH]: {
    rows: [
      "...oo...",
      "o.oooo..",
      "ooooowo.",
      "ooooooo.",
      "o.oooo..",
      "...oo...",
    ],
    colors: { o: "#ff8a3c", w: "#fff8ec" },
  },
  [Material.ANT]: {
    rows: ["......r.", "rr.rrrrr", "rrrrrrr.", ".r.r.r..", "r.r.r.r."],
    colors: { r: "#d8403f" },
  },
  [Material.EMPTY]: {
    rows: [
      "....ppp.",
      "...ppppp",
      "..pppppw",
      ".wppppw.",
      "wwwppw..",
      ".wwww...",
    ],
    colors: { p: "#e56f9b", w: "#f3eee3" },
  },
  wind: {
    rows: [
      "...bbb..",
      "......b.",
      "bbbbbb..",
      "........",
      "bbbbbbb.",
      ".......b",
      "....bbb.",
    ],
    colors: { b: "#c9dde2" },
  },
  lightning: {
    rows: [
      "....yy..",
      "...yy...",
      "..yyyyy.",
      "....yy..",
      "...yy...",
      "..yy....",
      "..y.....",
    ],
    colors: { y: "#ffe066" },
  },
};

const square = (x: number, y: number) => `M${x} ${y}h1v1h-1z`;

function trace(tool: Tool) {
  const picture = PICTURES[tool];
  if (picture) {
    const top = (SIZE - picture.rows.length) >> 1;
    return Object.entries(picture.colors).map(([letter, color]) => ({
      color,
      path: picture.rows
        .flatMap((row, y) =>
          [...row].map((cell, x) =>
            cell === letter ? square(x, y + top) : "",
          ),
        )
        .join(""),
    }));
  }
  const { colors } = MATERIALS[tool as Material];
  const paths = colors.map(() => "");
  for (let i = 0; i < SIZE * SIZE; i++) {
    // Scattered, but the same on the server and in the browser.
    const scattered = (i * 7919 + (i >> 3) * 104_729 + ((i * i) % 13)) % 97;
    paths[scattered % colors.length] += square(i % SIZE, i >> 3);
  }
  return colors.map((color, index) => ({ color, path: paths[index] }));
}

export function Swatch({ tool }: { tool: Tool }) {
  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      shapeRendering="crispEdges"
    >
      {trace(tool).map(({ color, path }) => (
        <path key={color} fill={color} d={path} />
      ))}
    </svg>
  );
}
