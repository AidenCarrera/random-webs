export type Ink = {
  name: string;
  /** The page behind the note. */
  page: string;
  /** Text, lines, and the portrait. */
  dark: string;
  /** Background colors that run into each other across the note. */
  iris: [string, string, string];
  /** The big rosette, from its middle outwards. */
  petals: [string, string, string, string];
  /** The big number changes between these as the note tilts. */
  shift: [string, string];
};

export const INKS: Ink[] = [
  {
    name: "Moss",
    page: "#9dbb4c",
    dark: "#1d2c12",
    iris: ["#d3b13a", "#7fae45", "#2f9a7a"],
    petals: ["#1f7a5c", "#5f9a2f", "#c9a227", "#3f8f6a"],
    shift: ["#8a3a12", "#155f4a"],
  },
  {
    name: "Marigold",
    page: "#f9a825",
    dark: "#3a1430",
    iris: ["#f6b63c", "#ef6f4d", "#d94f8a"],
    petals: ["#c2185b", "#e4572e", "#f39c12", "#d6456f"],
    shift: ["#5b1a6e", "#0d6b58"],
  },
  {
    name: "Lagoon",
    page: "#3fb8a5",
    dark: "#0b2c3f",
    iris: ["#7cc36a", "#2fb3a6", "#3f7fc4"],
    petals: ["#1d5fa8", "#16918f", "#6db33f", "#2a86b8"],
    shift: ["#7a1f7d", "#0a5a8f"],
  },
  {
    name: "Coral",
    page: "#f27b6a",
    dark: "#4a0f1c",
    iris: ["#f0a35e", "#ea5f5f", "#a65bb0"],
    petals: ["#8e3a9d", "#d63a4c", "#ef8a3c", "#c04a86"],
    shift: ["#0f5f73", "#7d1b57"],
  },
  {
    name: "Lilac",
    page: "#b39ae0",
    dark: "#24164a",
    iris: ["#e58ab8", "#9a7ad6", "#4fa3d1"],
    petals: ["#3f51b5", "#8e44ad", "#d9629a", "#5b8fd6"],
    shift: ["#0b6b62", "#5a1f8f"],
  },
];
