export const THEMES = {
  Birthday: {
    icon: "🎂",
    emojis: ["🎈", "🎉", "🥳", "✨", "🎁", "🍰", "🍾", "🥂"],
    colors: ["#ec4899", "#8b5cf6", "#06b6d4", "#22c55e", "#ffffff"],
  },
  Beach: {
    icon: "🌴",
    emojis: ["🌴", "🍹", "🍍", "🌺", "🐠", "🦩", "🥥", "☀️"],
    colors: ["#ff5f7e", "#ffd23f", "#ffffff", "#ff8a3d", "#7c4dff"],
  },
  Holiday: {
    icon: "🎄",
    emojis: ["🎄", "🎁", "⛄", "❄️", "🍪", "🦌", "🔔", "⭐"],
    colors: ["#22a55b", "#ffffff", "#ffc53d", "#8ee3f5", "#0f7a43"],
  },
  "New Year": {
    icon: "🍾",
    emojis: ["🍾", "🥂", "🎆", "✨", "🎉", "⭐", "🥳", "💫"],
    colors: ["#ffd257", "#ffffff", "#ff5fb0", "#6ec8ff", "#b69cff"],
  },
};

export type ThemeName = keyof typeof THEMES;
export type Theme = (typeof THEMES)[ThemeName];
