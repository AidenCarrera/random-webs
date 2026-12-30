/**
 * Name, color, then extensions or whole file names. Code also has the usual
 * bytes per line, measured across 15 popular repositories.
 */
const TYPES: [
  name: string,
  color: string,
  matches: string,
  lineBytes?: number,
][] = [
  ["TypeScript", "#59a8ff", "ts tsx mts cts", 36],
  ["JavaScript", "#f8d35f", "js jsx mjs cjs coffee", 32],
  ["Python", "#7ddf8a", "py pyi pyx ipynb", 37],
  ["Go", "#45d6ee", "go", 28],
  ["Rust", "#ff8f5e", "rs", 34],
  ["Java", "#ff9d6b", "java kt kts scala groovy clj", 36],
  ["C", "#ff7eb0", "c h cc cpp cxx hpp hh m mm cs zig", 37],
  ["Ruby", "#ff6b78", "rb erb rake gemspec", 28],
  ["PHP", "#9d9bff", "php twig", 32],
  ["Swift", "#ff7a52", "swift dart", 34],
  ["Shell", "#b9e769", "sh bash zsh fish ps1 bat lua pl vim", 34],
  ["Markup", "#ff9a7a", "html htm vue svelte astro hbs ejs pug njk", 27],
  ["Styles", "#c98bff", "css scss sass less styl", 25],
  ["Data", "#ffad5c", "json jsonc yaml yml toml xml csv sql graphql proto"],
  ["Docs", "#60d394", "md mdx txt rst adoc pdf tex"],
  ["Images", "#ff7b9c", "png jpg jpeg gif webp svg ico avif psd"],
  ["Media", "#ff9ee6", "mp3 wav ogg m4a flac aac mp4 mov webm mkv glb gltf"],
  ["Fonts", "#e4d4ff", "woff woff2 ttf otf eot"],
  [
    "Config",
    "#9ba8bd",
    "lock gitignore gitattributes npmrc nvmrc prettierrc eslintrc babelrc editorconfig env example conf ini cfg makefile dockerfile cmake gradle bazel nix",
  ],
];

type FileType = { name: string; color: string; lineBytes?: number };

export const FILE_TYPES: FileType[] = [
  ...TYPES.map(([name, color, , lineBytes]) => ({ name, color, lineBytes })),
  { name: "Other", color: "#57d6d1" },
];

const OTHER = FILE_TYPES.length - 1;
const INDEX_BY_MATCH = new Map(
  TYPES.flatMap(([, , matches], index) =>
    matches.split(" ").map((match) => [match, index] as const),
  ),
);

/** An index into `FILE_TYPES`. */
export function getFileType(fileName: string): number {
  const extension = fileName.split(".").at(-1)!.toLowerCase();
  return INDEX_BY_MATCH.get(extension) ?? OTHER;
}

/** Code by its extension, but not something people write line by line. */
const NOT_WRITTEN = /\.(min\.\w+|ipynb)$/i;

/** The usual bytes per line, or undefined if it isn't code. */
const getLineBytes = (path: string) =>
  NOT_WRITTEN.test(path)
    ? undefined
    : FILE_TYPES[getFileType(path.slice(path.lastIndexOf("/") + 1))].lineBytes;

export const isCode = (path: string) => getLineBytes(path) !== undefined;

/** About how many lines of code a file of this size has. */
export function estimateLines(path: string, bytes: number): number {
  const lineBytes = getLineBytes(path);
  return lineBytes ? Math.ceil(bytes / lineBytes) : 0;
}
