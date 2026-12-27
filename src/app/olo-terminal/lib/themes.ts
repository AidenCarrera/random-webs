export type Theme = {
  name: string;
  bg: string;
  panel: string;
  border: string;
  text: string;
  shadow: string;
};

export const THEMES: Theme[] = [
  {
    name: "Tokyo",
    bg: "#1a1b26",
    panel: "#1a1b26",
    border: "#414868",
    text: "#a9b1d6",
    shadow: "0 25px 50px -12px rgba(0, 0, 0, 0.45)",
  },
  {
    name: "Amber",
    bg: "#17130f",
    panel: "#1c1711",
    border: "#7c5f28",
    text: "#f0c674",
    shadow: "0 0 24px rgba(240, 198, 116, 0.12)",
  },
  {
    name: "Ice",
    bg: "#101820",
    panel: "#111c24",
    border: "#2f6477",
    text: "#9fd9e8",
    shadow: "0 0 24px rgba(159, 217, 232, 0.12)",
  },
  {
    name: "Forest",
    bg: "#111713",
    panel: "#162019",
    border: "#4f7a5a",
    text: "#b8d8b0",
    shadow: "0 0 24px rgba(79, 122, 90, 0.14)",
  },
  {
    name: "Sunset",
    bg: "#1b1410",
    panel: "#241a14",
    border: "#c9764a",
    text: "#f2c7a1",
    shadow: "0 0 24px rgba(201, 118, 74, 0.14)",
  },
  {
    name: "Rose",
    bg: "#181214",
    panel: "#20171a",
    border: "#b86a7f",
    text: "#f1c7d2",
    shadow: "0 0 24px rgba(184, 106, 127, 0.14)",
  },
];

export const MATRIX_THEME: Theme = {
  name: "Matrix",
  bg: "#000000",
  panel: "#000000",
  border: "#008f11",
  text: "#00ff41",
  shadow: "0 0 20px rgba(0, 143, 17, 0.25)",
};
