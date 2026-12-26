/** Name, color, then extensions or whole file names. */
const TYPES: [name: string, color: string, matches: string][] = [
  ["TypeScript", "#59a8ff", "ts tsx mts cts"],
  ["JavaScript", "#f8d35f", "js jsx mjs cjs coffee"],
  ["Python", "#7ddf8a", "py pyi pyx ipynb"],
  ["Go", "#45d6ee", "go"],
  ["Rust", "#ff8f5e", "rs"],
  ["Java", "#ff9d6b", "java kt kts scala groovy clj"],
  ["C", "#ff7eb0", "c h cc cpp cxx hpp hh m mm cs zig"],
  ["Ruby", "#ff6b78", "rb erb rake gemspec"],
  ["PHP", "#9d9bff", "php twig"],
  ["Swift", "#ff7a52", "swift dart"],
  ["Shell", "#b9e769", "sh bash zsh fish ps1 bat lua pl vim"],
  ["Markup", "#ff9a7a", "html htm vue svelte astro hbs ejs pug njk"],
  ["Styles", "#c98bff", "css scss sass less styl"],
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

type FileType = { name: string; color: string };

export const FILE_TYPES: FileType[] = [
  ...TYPES.map(([name, color]) => ({ name, color })),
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
