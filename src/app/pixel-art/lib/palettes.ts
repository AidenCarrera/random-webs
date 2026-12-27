// prettier-ignore
export const PALETTES = {
  Classic: [
    "#000000", "#ffffff", "#595652", "#696a6a", "#847e87", "#9badb7", "#cbdbfc", "#222034",
    "#3f3f74", "#306082", "#5b6ee1", "#639bff", "#5fcde4", "#323c39", "#4b692f", "#37946e",
    "#6abe30", "#99e550", "#fbf236", "#524b24", "#8a6f30", "#8f974a", "#d9a066", "#eec39a",
    "#663931", "#8f563b", "#df7126", "#ac3232", "#d95763", "#45283c", "#d77bba", "#76428a",
  ],
  Arcade: [
    "#000000", "#1d2b53", "#7e2553", "#008751", "#ab5236", "#5f574f", "#c2c3c7", "#fff1e8",
    "#ff004d", "#ffa300", "#ffec27", "#00e436", "#29adff", "#83769c", "#ff77a8", "#ffccaa",
  ],
  Handheld: ["#0f380f", "#306230", "#8bac0f", "#9bbc0f"],
};

export type PaletteName = keyof typeof PALETTES;

export const PALETTE_NAMES = Object.keys(PALETTES) as PaletteName[];
