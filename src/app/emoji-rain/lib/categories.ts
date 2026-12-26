type Category = {
  emojis: string[];
  /** From top to bottom. */
  sky: [string, string];
  /** The headline. */
  ink: string;
  /** Selected controls and the umbrella. */
  accent: string;
  isDark?: boolean;
};

export const CATEGORIES = {
  rain: {
    emojis: ["💧", "🌧️", "☔", "⛈️", "🌊", "💦"],
    sky: ["#c5e8fd", "#ffffff"],
    ink: "#0369a1",
    accent: "#0284c7",
  },
  money: {
    emojis: ["💸", "💰", "💵", "💎", "🪙", "📈", "🏦"],
    sky: ["#bcf5dc", "#ffffff"],
    ink: "#047857",
    accent: "#059669",
  },
  love: {
    // prettier-ignore
    emojis: ["❤️", "💖", "🥰", "💌", "💘", "💝", "💕", "😘", "😍", "💓", "💞", "🌹", "💋"],
    sky: ["#fed7db", "#ffffff"],
    ink: "#be123c",
    accent: "#e11d48",
  },
  food: {
    // prettier-ignore
    emojis: ["🍔", "🍕", "🌮", "🍟", "🍣", "🍜", "🍩", "🍪", "🍰", "🍫", "🍿", "☕", "🥤", "🍎", "🍓", "🍉"],
    sky: ["#fee0bc", "#ffffff"],
    ink: "#c2410c",
    accent: "#ea580c",
  },
  space: {
    emojis: ["🚀", "🛸", "🪐", "⭐", "🌟", "✨", "☄️", "🌙", "🌌", "👽"],
    sky: ["#0a0a18", "#1e1b4b"],
    ink: "#7dd3fc",
    accent: "#0ea5e9",
    isDark: true,
  },
  music: {
    emojis: ["🎵", "🎶", "🎸", "🎹", "🎧", "🎤", "🥁", "🎷", "🎺"],
    sky: ["#eddfff", "#ffffff"],
    ink: "#7e22ce",
    accent: "#9333ea",
  },
  tech: {
    emojis: ["💻", "🖥️", "⌨️", "🖱️", "📱", "🤖", "👾", "💾", "🔋", "📡"],
    sky: ["#b7f5fd", "#ffffff"],
    ink: "#0e7490",
    accent: "#0891b2",
  },
  ocean: {
    emojis: ["🐳", "🐬", "🐙", "🦈", "🐠", "🦀", "🦑", "🌊", "🐚"],
    sky: ["#6ec9f1", "#ffffff"],
    ink: "#1d4ed8",
    accent: "#0284c7",
  },
  animals: {
    emojis: ["🐶", "🐱", "🦊", "🐼", "🦁", "🐯", "🐸", "🐧", "🦄", "🦉"],
    sky: ["#c9f9d9", "#ffffff"],
    ink: "#15803d",
    accent: "#16a34a",
  },
  nature: {
    emojis: ["🌸", "🌻", "🌹", "🌲", "🌳", "🌵", "🍀", "🍁", "🍂", "🌿"],
    sky: ["#c9f9d9", "#fef3c7"],
    ink: "#047857",
    accent: "#059669",
  },
  party: {
    emojis: ["🎉", "🎈", "🎊", "🥳", "🎂", "🎁", "🎆", "🎇"],
    sky: ["#f7dafe", "#ffffff"],
    ink: "#a21caf",
    accent: "#c026d3",
  },
  sports: {
    emojis: ["⚽", "🏀", "🏈", "⚾", "🎾", "🏐", "🏆", "🥇"],
    sky: ["#fee0bc", "#fef08a"],
    ink: "#b45309",
    accent: "#d97706",
  },
  magic: {
    emojis: ["✨", "🔮", "🪄", "🧙", "🧚", "🐉", "🦄"],
    sky: ["#180f2d", "#2d0f50"],
    ink: "#d8b4fe",
    accent: "#a855f7",
    isDark: true,
  },
  spooky: {
    emojis: ["👻", "🎃", "💀", "🦇", "🕷️", "🕸️", "🧟", "🧛"],
    sky: ["#0f0f0f", "#262626"],
    ink: "#d6d3d1",
    accent: "#78716c",
    isDark: true,
  },
  fire: {
    emojis: ["🔥", "💥", "🧨", "🌋", "🚒"],
    sky: ["#fee0bc", "#fa9d9d"],
    ink: "#b91c1c",
    accent: "#dc2626",
  },
  faces: {
    // prettier-ignore
    emojis: [
      "😀", "😃", "😄", "😁", "😆", "😅", "😂", "🤣", "😊", "😇", "🙂", "🙃", "😉", "😌", "😍", "🥰", "😘", "😗", "😙", "😚",
      "😋", "😛", "😝", "😜", "🤪", "🤨", "🧐", "🤓", "😎", "🥸", "🤩", "🥳", "😏", "😒", "😞", "😔", "😟", "😕", "🙁", "☹️",
      "😣", "😖", "😫", "😩", "🥺", "😢", "😭", "😤", "😠", "😡", "🤬", "🤯", "😳", "🥵", "🥶", "😱", "😨", "😰", "😥", "😓",
      "🤗", "🤔", "🫣", "🤭", "🤫", "🤥", "😶", "😶‍🌫️", "😐", "😑", "😬", "🫨", "🫠", "🙄", "😯", "😦", "😧", "😮", "😲", "🥱",
      "😴", "🤤", "😪", "😵", "😵‍💫", "🫥", "🤐", "🥴", "🤢", "🤮", "🤧", "😷", "🤒", "🤕", "🤑", "🤠",
    ],
    sky: ["#fef3a5", "#ffffff"],
    ink: "#a16207",
    accent: "#ca8a04",
  },
} satisfies Record<string, Category>;

export type CategoryName = keyof typeof CATEGORIES;

export const CATEGORY_NAMES = Object.keys(CATEGORIES) as CategoryName[];

/** The latest choice sets the mood. */
export const getMood = (selected: CategoryName[]): Category =>
  CATEGORIES[selected.at(-1)!];

/** The part after "Cloudy with a chance of". */
export function getForecast(selected: CategoryName[]) {
  if (selected.length === CATEGORY_NAMES.length) return "a rainbow storm";
  if (selected.length > 2) return "a wild mix";
  return selected.join(" & ");
}
