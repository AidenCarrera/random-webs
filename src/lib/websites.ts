export const WEBSITE_CATEGORIES = [
  { id: "games", label: "Games" },
  { id: "simulations", label: "Simulations" },
  { id: "audio", label: "Audio tools" },
  { id: "visual", label: "Visual experiments" },
  { id: "utilities", label: "Utilities" },
] as const;

export type WebsiteCategoryId = (typeof WEBSITE_CATEGORIES)[number]["id"];

export type HomeLinkCorner =
  "top-left" | "top-right" | "bottom-left" | "bottom-right";

type HexColor = `#${string}`;

export type WebsiteEntry = {
  path: string;
  lastModified: string;
  title: string;
  category: WebsiteCategoryId;
  blurb: string;
  // The website's main color on first load, for its card.
  colors: [HexColor, HexColor, ...HexColor[]];
  // Corner for the home badge (defaults to top-left).
  homeLink?: HomeLinkCorner;
  // Mobile corner override, or "hidden". Falls back to homeLink.
  homeLinkMobile?: HomeLinkCorner | "hidden";
  metadata: {
    title: string;
    description: string;
  };
};

export const WEBSITES: WebsiteEntry[] = [
  {
    path: "/2048",
    lastModified: "2026-12-26",
    title: "2048",
    category: "games",
    blurb: "The computer plays. You ruin it.",
    colors: ["#dcb488", "#a87a4e"],
    metadata: {
      title: "2048 - The Computer Plays, You Ruin It",
      description:
        "2048 with the roles swapped. The computer slides the tiles, and you decide where every new one lands. Get it stuck as early as you can, and watch it panic.",
    },
  },
  {
    path: "/algo-race",
    lastModified: "2026-12-25",
    title: "Algo Race",
    category: "simulations",
    blurb: "Algorithms race to the finish.",
    colors: ["#ffffff", "#498bf6", "#22be8c", "#f5a61e", "#f54c6a"],
    homeLink: "bottom-left",
    homeLinkMobile: "top-left",
    metadata: {
      title: "Algo Race - Sorting Algorithm Visualizer",
      description:
        "Pick a winner, then watch six sorting algorithms race in slow motion at their real measured speeds. Change the size and starting order to turn the results upside down.",
    },
  },
  {
    path: "/arcana-tarot",
    lastModified: "2026-12-25",
    title: "Arcana Tarot",
    category: "games",
    blurb: "Draw the cards.",
    colors: ["#5b21a8", "#7a35d0", "#f6d01a"],
    metadata: {
      title: "Arcana Tarot - Virtual Tarot Readings",
      description:
        "Choose three cards from a shuffled deck for your past, present, and future, then turn them over to see the 1909 tarot art in gold foil and explore what each one means.",
    },
  },
  {
    path: "/ascii-vision",
    lastModified: "2026-12-22",
    title: "ASCII Vision",
    category: "visual",
    blurb: "Photos and video in text.",
    colors: ["#047a04", "#1fe01f"],
    metadata: {
      title: "ASCII Vision - Image to ASCII Art",
      description:
        "Turn photos, videos, or your live camera into ASCII art. Adjust characters, colors, contrast, and detail, or draw the picture with your own words.",
    },
  },
  {
    path: "/beat-maker",
    lastModified: "2026-12-26",
    title: "Beat Maker",
    category: "audio",
    blurb: "A beat studio in your browser.",
    colors: ["#ff6b5e", "#ffc247", "#3ed6b5", "#6f9dff"],
    metadata: {
      title: "Beat Maker - Beat Studio in Your Browser",
      description:
        "Make beats online. Pick a style, program drums, slide 808s, chop your own samples, jam with patterns, build a song, and save it as WAV. No download required.",
    },
  },
  {
    path: "/blackout",
    lastModified: "2026-12-24",
    title: "Blackout",
    category: "games",
    blurb: "Scan the dark.",
    colors: ["#33383a", "#000000"],
    homeLink: "bottom-left",
    homeLinkMobile: "top-right",
    metadata: {
      title: "Blackout",
      description:
        "Explore a pitch-black museum with a scanner that paints everything it touches, as you search for signal beacons and a way out. You may not be alone.",
    },
  },
  {
    path: "/boids-simulator",
    lastModified: "2026-12-27",
    title: "Boids Simulator",
    category: "simulations",
    blurb: "Emergent boid movement.",
    colors: ["#c7ee55", "#2f6b35"],
    metadata: {
      title: "Boids Simulator - Interactive Flocking Lab",
      description:
        "Steer a living flock with your pointer, draw walls for it to fly around, and let a hawk loose. Tune vision, forces, and speed in real time, with glowing trails and three ways to color it.",
    },
  },
  {
    path: "/click-speed-test",
    lastModified: "2026-12-25",
    title: "Click Speed Test",
    category: "games",
    blurb: "A clicks per second test.",
    colors: ["#1b5eed", "#1d3a7a"],
    metadata: {
      title: "Click Speed Test - Measure CPS",
      description:
        "How fast can you click? Measure your clicks per second over 5, 10, or 30 seconds, race the pace of your own record, or keep the ring alive in survival.",
    },
  },
  {
    path: "/conway-multiverse",
    lastModified: "2026-10-07",
    title: "Conway Multiverse",
    category: "simulations",
    blurb: "2,116 universes of life at once.",
    colors: ["#3d4678", "#252b50"],
    metadata: {
      title: "Conway Multiverse - Every Life-like Rule at Once",
      description:
        "Draw one pattern and watch it play out in 2,116 universes at once, each a life-like cellular automaton with its own rule. Then step inside any of them and bend its laws.",
    },
  },
  {
    path: "/currency-creator",
    lastModified: "2026-12-25",
    title: "Currency Creator",
    category: "visual",
    blurb: "Print your own banknote.",
    colors: ["#a6c452", "#8aa63f"],
    metadata: {
      title: "Currency Creator - Make Your Own Banknote",
      description:
        "Print a banknote for a bank, a currency, and a face of your choosing. Shape the pattern, tilt it to see the ink change color, and hide a message for the UV lamp.",
    },
  },
  {
    path: "/dont-click-me",
    lastModified: "2026-12-24",
    title: "Don't Click Me",
    category: "games",
    blurb: "Do not click.",
    colors: ["#7c7c7c", "#484848"],
    metadata: {
      title: "Don't Click Me - Interactive Button Game",
      description:
        "A game about a button that tells you not to click it. It runs, hides, and begs to be left alone. Can you resist the temptation?",
    },
  },
  {
    path: "/emoji-rain",
    lastModified: "2026-12-25",
    title: "Emoji Rain",
    category: "visual",
    blurb: "Falling icons.",
    colors: ["#ffffff", "#a5ecd0"],
    metadata: {
      title: "Emoji Rain - Falling Emoji Animation",
      description:
        "Make it rain emojis, or any word you type. Set the weather from a drizzle to a monsoon, let it pile up, and hold up an umbrella to stay dry.",
    },
  },
  {
    path: "/encoded-message",
    lastModified: "2026-12-22",
    title: "Encoded Message",
    category: "visual",
    blurb: "Decode the message.",
    colors: ["#74849e", "#3f4c64"],
    metadata: {
      title: "Encoded Message - Decrypt the Story",
      description:
        "Hover over the encrypted transmission to decrypt the message and unveil the secret story.",
    },
  },
  {
    path: "/falling-sand",
    lastModified: "2026-12-25",
    title: "Falling Sand",
    category: "simulations",
    blurb: "A reactive particle sandbox.",
    colors: ["#e5b85d", "#a8742f"],
    metadata: {
      title: "Falling Sand - Interactive Particle Sandbox",
      description:
        "Pour sand, water, lava, and 23 more materials into a world that reacts. Put up endless taps, call down lightning, raise fish and ants, and find 14 hidden reactions.",
    },
  },
  {
    path: "/focus-timer",
    lastModified: "2026-12-22",
    title: "Focus Timer",
    category: "utilities",
    blurb: "A countdown for deep work.",
    colors: ["#ffffff", "#000000"],
    metadata: {
      title: "Focus Timer - Pomodoro Timer",
      description:
        "Boost your productivity with a clean, customizable Pomodoro focus timer. Designed to help you stay on task and manage your study/work sessions.",
    },
  },
  {
    path: "/fluid-simulation",
    lastModified: "2026-12-22",
    title: "Fluid Simulation",
    category: "simulations",
    blurb: "Stir a field of glowing particles.",
    colors: ["#8a2ab8", "#551878"],
    metadata: {
      title: "Fluid Simulation - Interactive WebGL 2 Particles",
      description:
        "Paint a glowing WebGL 2 fluid made of dust, silk, or glossy ink. Stir, spin, pull, and push it, repeat every stroke in symmetry, or freeze time and let it all go at once.",
    },
  },
  {
    path: "/fractal-explorer",
    lastModified: "2026-12-22",
    title: "Fractal Explorer",
    category: "visual",
    blurb: "Infinite geometric patterns.",
    colors: ["#5b14b8", "#c026f0"],
    metadata: {
      title: "Fractal Explorer - Mandelbrot Viewer",
      description:
        "Zoom into the Mandelbrot set until it is wider than the observable universe. Dive in on autopilot, turn any spot into its own Julia set, hear the edge, and share where you end up.",
    },
  },
  {
    path: "/gravity-box",
    lastModified: "2026-12-22",
    title: "Gravity Box",
    category: "simulations",
    blurb: "A physics sandbox.",
    colors: ["#3f70d0", "#274486"],
    homeLinkMobile: "bottom-right",
    metadata: {
      title: "Gravity Box - Physics Sandbox",
      description:
        "Experiment with gravity, collisions, and object physics in a playful sandbox where every setting changes the simulation.",
    },
  },
  {
    path: "/hypno-spiral",
    lastModified: "2026-12-24",
    title: "Hypno Spiral",
    category: "visual",
    blurb: "An optical illusion.",
    colors: ["#ff1a1a", "#ffe600", "#00d926", "#00d5ff", "#2a1aff", "#ff00ff"],
    metadata: {
      title: "Hypno Spiral - Interactive Hypnotic Spiral",
      description:
        "Move your mouse to shape a mesmerizing hypnotic spiral as it shifts and evolves in real time, creating endlessly unique visual patterns.",
    },
  },
  {
    path: "/lava-lamp",
    lastModified: "2026-12-25",
    title: "Lava Lamp",
    category: "visual",
    blurb: "A simulated lava lamp.",
    colors: ["#ff8a52", "#c8402f", "#7d2347"],
    metadata: {
      title: "Lava Lamp - Interactive Lava Simulation",
      description:
        "Relax with a glowing lava lamp in three shapes. Mix your own wax and liquid colors, turn up the heat, pull the wax around, and tip the lamp to stir it all up.",
    },
  },
  {
    path: "/lofi-pixel-study",
    lastModified: "2026-12-24",
    title: "Lofi Pixel Study",
    category: "audio",
    blurb: "Music and pixels.",
    colors: ["#c06a3c", "#74342e"],
    homeLink: "top-right",
    metadata: {
      title: "Lofi Pixel Study",
      description:
        "Relax, study, or work in a cozy pixel art café with lofi music, a focus timer, lamps to switch on, weather to change, and a cat to pet.",
    },
  },
  {
    path: "/magic-8-ball",
    lastModified: "2026-12-24",
    title: "Magic 8 Ball",
    category: "games",
    blurb: "Ask a question.",
    colors: ["#232120", "#e7e5e4", "#232120"],
    metadata: {
      title: "Magic 8 Ball - Decision Maker",
      description:
        "Ask a question, grab the Magic 8 Ball, and give it a shake. A realistic version of the fortune-telling toy, with three more balls that have opinions of their own.",
    },
  },
  {
    path: "/mandala-maker",
    lastModified: "2026-12-22",
    title: "Mandala Maker",
    category: "visual",
    blurb: "Symmetrical drawing.",
    colors: ["#00ffea", "#0c958c"],
    metadata: {
      title: "Mandala Maker - Symmetrical Drawing Tool",
      description:
        "Draw radial artwork with mirrored symmetry, neon and ink brushes, and color palettes, then replay it stroke by stroke or save it as an image.",
    },
  },
  {
    path: "/matrix-rain",
    lastModified: "2026-10-07",
    title: "Matrix Rain",
    category: "visual",
    blurb: "Falling code.",
    colors: ["#00c832", "#015a10"],
    homeLink: "bottom-left",
    homeLinkMobile: "top-left",
    metadata: {
      title: "Matrix Rain - Hacker Terminal",
      description:
        "Type like you're in a hacker movie as code appears across the screen with a Matrix-inspired digital rain effect in the background.",
    },
  },
  {
    path: "/maze-generator",
    lastModified: "2026-10-07",
    title: "Maze Generator",
    category: "simulations",
    blurb: "Make a maze, then escape it.",
    colors: ["#8cf0a4", "#a6ee7e"],
    homeLink: "bottom-left",
    homeLinkMobile: "top-left",
    metadata: {
      title: "Maze Generator - Build, Explore, and Solve Mazes",
      description:
        "Make square, round, hexagon, triangle, or heart mazes with backtracking, Prim's, or Kruskal's algorithm. Walk through them, or watch depth-first, breadth-first, and A* search color in the way out.",
    },
  },
  {
    path: "/mindful-breathe",
    lastModified: "2026-10-09",
    title: "Mindful Breathe",
    category: "utilities",
    blurb: "A breathing guide.",
    colors: ["#7faaee", "#c3a5ee", "#f3a5d4"],
    metadata: {
      title: "Mindful Breathe - Breathing Visualizer",
      description:
        "Slow down with a gently pulsing orb, ambient music, and even, box, or 4-7-8 breathing patterns, in a timed session or for as long as you like.",
    },
  },
  {
    path: "/morse-code",
    lastModified: "2026-12-22",
    title: "Morse Code",
    category: "utilities",
    blurb: "Translate taps.",
    colors: ["#cc8d3f", "#6f492b"],
    metadata: {
      title: "Morse Code - Translate and Encode",
      description:
        "Type a message and hear a vintage telegraph tap it out in Morse code, or work the brass key yourself. Set the speed and pitch, and learn from the Morse sheet.",
    },
  },
  {
    path: "/olo-terminal",
    lastModified: "2026-12-26",
    title: "Olo Terminal",
    category: "utilities",
    blurb: "A command line interface.",
    colors: ["#6a74b8", "#41487e"],
    metadata: {
      title: "Olo Terminal - Web Command Line",
      description:
        "Explore a Linux-inspired browser terminal filled with playful interactions, hidden surprises, and entertaining utilities waiting to be discovered.",
    },
  },
  {
    path: "/pad-synth",
    lastModified: "2026-12-22",
    title: "Pad Synth",
    category: "audio",
    blurb: "An atmospheric synthesizer.",
    colors: ["#ffffff", "#dfe5ee"],
    metadata: {
      title: "Pad Synth - Browser Synth",
      description:
        "Play notes across major, minor, pentatonic, and blues scales with selectable waveforms, volume, reverb, and echo controls in a soft tactile interface.",
    },
  },
  {
    path: "/particle-collider",
    lastModified: "2026-10-09",
    title: "Particle Collider",
    category: "simulations",
    blurb: "Simulating collisions.",
    colors: ["#4f46b4", "#342e80"],
    homeLink: "bottom-left",
    homeLinkMobile: "top-right",
    metadata: {
      title: "Particle Collider - Attract & Repel Particles",
      description:
        "Shape a glowing particle field with your mouse. Switch between attraction and repulsion, then tune force strength and particle count in real time.",
    },
  },
  {
    path: "/party-mode",
    lastModified: "2026-12-24",
    title: "Party Mode",
    category: "visual",
    blurb: "Flashing lights and colors.",
    colors: ["#ff8f38", "#fdcf48"],
    homeLink: "bottom-left",
    homeLinkMobile: "top-left",
    metadata: {
      title: "Party Mode - Celebration Button",
      description:
        "Hit the button for confetti, music, and dancing letters, then keep hitting it until the lights go down and the mirror ball drops.",
    },
  },
  {
    path: "/pixel-art",
    lastModified: "2026-12-25",
    title: "Pixel Art",
    category: "visual",
    blurb: "A small canvas.",
    colors: ["#ffffff", "#33478a"],
    homeLink: "bottom-right",
    homeLinkMobile: "top-right",
    metadata: {
      title: "Pixel Art - Simple Sprite Maker",
      description:
        "Draw pixel art and bring it to life frame by frame. Mirror your strokes, switch palettes, choose the paper, and save it as a PNG or GIF.",
    },
  },
  {
    path: "/polyrhythm-visualizer",
    lastModified: "2026-12-25",
    title: "Polyrhythm Visualizer",
    category: "audio",
    blurb: "Overlapping time signatures.",
    colors: ["#4a4560", "#2e2a3e"],
    homeLink: "bottom-left",
    homeLinkMobile: "top-left",
    metadata: {
      title: "Polyrhythm Visualizer - Layered Rhythms",
      description:
        "Stack rhythms of up to 12 beats, each with its own shape, and see where they meet in circle, timeline, bloom, and 3D views. Tap any beat to silence it.",
    },
  },
  {
    path: "/repo-visualizer",
    lastModified: "2026-12-22",
    title: "Repo Visualizer",
    category: "utilities",
    blurb: "Watch a repository grow.",
    colors: ["#5f88de", "#1f3a78"],
    homeLink: "top-right",
    metadata: {
      title: "Repo Visualizer - GitHub History Visualizer",
      description:
        "Watch any GitHub repository or git log grow from its first commit into a glowing tree, with contributors racing along its branches. Follow one, zoom in, and save it as a picture or film.",
    },
  },
  {
    path: "/send-to-void",
    lastModified: "2026-12-25",
    title: "Send to the Void",
    category: "visual",
    blurb: "Throw text away.",
    colors: ["#9a58ab", "#3a2a66"],
    metadata: {
      title: "Send to the Void - Black Hole Message Shredder",
      description:
        "Type out your frustrations, or add a photo, and watch them get torn to shreds by a black hole that bends light around it. Save the moment as a GIF.",
    },
  },
  {
    path: "/shatter",
    lastModified: "2026-12-24",
    title: "Shatter",
    category: "simulations",
    blurb: "Break it. Watch it rebuild.",
    colors: ["#5a80d8", "#9a80d0"],
    homeLink: "bottom-left",
    metadata: {
      title: "Shatter - Interactive Cube Physics",
      description:
        "Thousands of tiny cubes hold a shape, or spell your own word, until you sweep through them. Blast them apart, drop them into a pile, and watch them leap back together.",
    },
  },
  {
    path: "/solar-system",
    lastModified: "2026-12-25",
    title: "Solar System",
    category: "simulations",
    blurb: "Orbital mechanics.",
    colors: ["#4a2f78", "#140e24"],
    homeLink: "top-right",
    metadata: {
      title: "Solar System - Custom Planet Sandbox",
      description:
        "Fly around the solar system as it is today, then make it yours. Drag planets to new orbits, invent worlds, throw comets, and swap the Sun for a black hole.",
    },
  },
  {
    path: "/sticky-notes",
    lastModified: "2026-12-22",
    title: "Sticky Notes",
    category: "utilities",
    blurb: "Pin your thoughts.",
    colors: ["#e0bf8c", "#fae378"],
    metadata: {
      title: "Sticky Notes - Draggable Note Board",
      description:
        "Create and arrange colorful sticky notes on a paper-like board with double-click or quick add, autosave, delete/reset controls, and Markdown export.",
    },
  },
  {
    path: "/style-pet",
    lastModified: "2026-12-26",
    title: "Style Pet",
    category: "games",
    blurb: "Four games on a tiny handheld.",
    colors: ["#3a809a", "#28586c"],
    metadata: {
      title: "Style Pet - Virtual Handheld Console",
      description:
        "Pick up a 3D handheld console, turn it over, and play its four small games. Raise and dress a pixel pet, then take it stacking, digging, and to the pinball table.",
    },
  },
  {
    path: "/text-converter",
    lastModified: "2026-12-24",
    title: "Text Converter",
    category: "utilities",
    blurb: "Convert text formats.",
    colors: ["#ff5cf4", "#6a2a8c"],
    homeLinkMobile: "bottom-left",
    metadata: {
      title: "Text Converter - Create secret messages",
      description:
        "Encode and decode text as binary, hex, Base64, or emoji, and explore classic ciphers. Paste a secret message and let it try to crack the code.",
    },
  },
  {
    path: "/typing-racer",
    lastModified: "2026-12-25",
    title: "Typing Racer",
    category: "games",
    blurb: "A typing speed test.",
    colors: ["#f02a1c", "#8c1c14"],
    metadata: {
      title: "Typing Racer - Typing WPM Race",
      description:
        "Type to race through a rainy neon city at night. Chase two rivals over one to three laps, keep a clean streak for a boost, or take on your own record in words per minute.",
    },
  },
  {
    path: "/zen-garden",
    lastModified: "2026-12-26",
    title: "Zen Garden",
    category: "visual",
    blurb: "Grow your garden.",
    colors: ["#ff8fba", "#f578a8"],
    homeLink: "bottom-left",
    homeLinkMobile: "top-left",
    metadata: {
      title: "Zen Garden - Landscape Sandbox",
      description:
        "Plant trees, rake sand, pour ponds, and light lanterns in a calm garden of your own, then save a picture of it.",
    },
  },
];

export const SITE_LAST_MODIFIED = "2026-12-22";
