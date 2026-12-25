export type Brush = {
  name: string;
  /** How much of the pointer's own speed the fluid picks up. */
  drag: number;
  /** Turns the fluid around the pointer, in screen heights per second. */
  spin: number;
  /** Draws the fluid in, or drives it away when negative. */
  pull: number;
  /** Streaks that run the way the fluid does. */
  icon: string;
};

export const STIR: Brush = {
  name: "Stir",
  drag: 1,
  spin: 0,
  pull: 0,
  icon: "M3 9c4-5 6-5 9-1s5 4 9-1M3 14c4-5 6-5 9-1s5 4 9-1M3 19c4-5 6-5 9-1s5 4 9-1",
};

export const PULL: Brush = {
  name: "Pull",
  drag: 0.15,
  spin: 0.25,
  pull: 1,
  icon: "M12 2v7M12 22v-7M2 12h7M22 12h-7M5 5l4.5 4.5M19 19l-4.5-4.5M19 5l-4.5 4.5M5 19l4.5-4.5",
};

export const BRUSHES: Brush[] = [
  STIR,
  {
    name: "Spin",
    drag: 0.4,
    spin: 1.6,
    pull: 0.15,
    icon: "M21 12a9 9 0 0 0-9-9M12 3a9 9 0 0 0-9 9M3 12a9 9 0 0 0 9 9M12 21a9 9 0 0 0 9-9M16 12a4 4 0 0 0-4-4M8 12a4 4 0 0 0 4 4",
  },
  PULL,
  {
    name: "Push",
    drag: 0.3,
    spin: 0,
    pull: -0.8,
    icon: "M12 9V2M12 15v7M9 12H2M15 12h7M9.5 9.5L5 5M14.5 14.5L19 19M14.5 9.5L19 5M9.5 14.5L5 19",
  },
];
