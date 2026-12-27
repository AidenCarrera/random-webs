export const PALETTES = [
  {
    name: "Rainbow",
    colors: ["#ff2d55", "#ffcc00", "#34e36a", "#00c2ff", "#a24bff"],
  },
  { name: "Lagoon", colors: ["#00ffea", "#1f7bff", "#8a5cff"] },
  { name: "Ember", colors: ["#ff3d1f", "#ffb300", "#ffe7a0"] },
  { name: "Orchid", colors: ["#ff5fa2", "#b36bff", "#7de3ff"] },
  { name: "Aurora", colors: ["#3dff9e", "#00d0ff", "#d06bff"] },
];

export const toGradient = (colors: string[]) =>
  `conic-gradient(${[...colors, colors[0]].join(", ")})`;
