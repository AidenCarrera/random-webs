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

export type WebsiteEntry = {
  path: string;
  lastModified: string;
  title: string;
  category: WebsiteCategoryId;
  blurb: string;
  accent: string;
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
    accent: "from-amber-100/90 via-orange-300/75 to-yellow-500/70",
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
    accent: "from-cyan-200/80 via-sky-300/70 to-blue-500/70",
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
    accent: "from-amber-300/80 via-orange-400/70 to-rose-500/75",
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
    accent: "from-lime-300/80 via-emerald-400/70 to-teal-500/70",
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
    accent: "from-fuchsia-300/75 via-pink-400/70 to-rose-500/70",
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
    accent: "from-cyan-300/80 via-violet-400/70 to-fuchsia-500/70",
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
    lastModified: "2026-12-25",
    title: "Boids Simulator",
    category: "simulations",
    blurb: "Emergent boid movement.",
    accent: "from-lime-200/80 via-green-300/70 to-emerald-500/70",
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
    accent: "from-yellow-200/80 via-orange-300/70 to-red-400/70",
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
    accent: "from-pink-300/85 via-cyan-300/70 to-violet-500/70",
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
    accent: "from-yellow-300/85 via-lime-500/70 to-emerald-500/70",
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
    accent: "from-red-300/80 via-rose-400/70 to-orange-500/70",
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
    accent: "from-sky-200/80 via-cyan-300/70 to-blue-500/70",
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
    accent: "from-blue-200/80 via-indigo-300/70 to-slate-500/70",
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
    accent: "from-amber-200/80 via-orange-300/70 to-red-500/70",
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
    accent: "from-emerald-200/80 via-green-300/70 to-teal-500/70",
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
    accent: "from-fuchsia-300/80 via-violet-400/70 to-cyan-400/75",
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
    accent: "from-violet-300/80 via-indigo-400/70 to-sky-500/70",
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
    accent: "from-stone-200/80 via-slate-300/70 to-zinc-500/70",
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
    accent: "from-purple-300/80 via-fuchsia-400/70 to-indigo-500/70",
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
    accent: "from-amber-200/80 via-orange-300/70 to-red-500/70",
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
    accent: "from-cyan-200/80 via-blue-300/70 to-indigo-500/70",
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
    accent: "from-slate-200/80 via-slate-400/70 to-indigo-500/70",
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
    accent: "from-teal-200/80 via-cyan-300/70 to-emerald-500/70",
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
    accent: "from-green-200/80 via-lime-400/70 to-emerald-600/70",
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
    accent: "from-lime-200/80 via-teal-400/70 to-blue-500/70",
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
    accent: "from-blue-200/80 via-sky-300/70 to-cyan-500/70",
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
    accent: "from-amber-200/80 via-yellow-300/70 to-orange-500/70",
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
    accent: "from-zinc-200/80 via-slate-400/70 to-teal-500/70",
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
    accent: "from-indigo-200/80 via-violet-300/70 to-fuchsia-500/70",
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
    accent: "from-orange-200/80 via-amber-300/70 to-pink-500/70",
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
    accent: "from-pink-200/80 via-fuchsia-400/70 to-yellow-400/70",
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
    accent: "from-rose-200/80 via-orange-300/70 to-amber-500/70",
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
    accent: "from-purple-200/80 via-indigo-300/70 to-cyan-500/70",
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
    accent: "from-zinc-300/80 via-slate-400/70 to-neutral-500/70",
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
    accent: "from-slate-300/80 via-zinc-500/70 to-black/70",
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
    accent: "from-sky-300/80 via-fuchsia-400/70 to-rose-500/70",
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
    accent: "from-sky-200/80 via-indigo-300/70 to-violet-500/70",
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
    accent: "from-yellow-100/90 via-amber-200/80 to-orange-300/80",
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
    accent: "from-pink-200/80 via-rose-300/70 to-purple-400/70",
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
    accent: "from-teal-200/80 via-emerald-300/70 to-cyan-500/70",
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
    accent: "from-orange-200/80 via-orange-400/70 to-red-600/70",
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
    accent: "from-stone-100/90 via-emerald-200/80 to-teal-400/70",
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
