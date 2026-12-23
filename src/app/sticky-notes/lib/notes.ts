import { readStorage, writeStorage } from "./storage";

const COLORS = ["yellow", "green", "pink", "blue", "purple"] as const;
type NoteColor = (typeof COLORS)[number];

export type Note = {
  id: number;
  text: string;
  x: number;
  y: number;
  color: NoteColor;
  rotation: number;
};

const STORAGE_KEY = "random-webs:sticky-notes:v1";

export const DEFAULT_NOTES: Note[] = [
  {
    id: 1,
    text: "Drag me around!",
    x: 100,
    y: 100,
    color: "yellow",
    rotation: -2,
  },
  {
    id: 2,
    text: "Double-click the background to create a new note.",
    x: 400,
    y: 250,
    color: "green",
    rotation: 1.5,
  },
];

export const createNote = (x: number, y: number): Note => ({
  id: Date.now(),
  text: "",
  x,
  y,
  color: COLORS[Math.floor(Math.random() * COLORS.length)],
  rotation: Math.random() * 10 - 5,
});

/** Repairs what it can, so one bad field never costs someone a note. */
function parseNote(value: unknown): Note[] {
  const note = value as Partial<Note> | null;
  if (typeof note?.id !== "number" || typeof note.text !== "string") return [];

  // Older saves stored Tailwind classes, such as "bg-yellow-200".
  const color = COLORS.find((name) => String(note.color).includes(name));

  return [
    {
      id: note.id,
      text: note.text,
      x: Number(note.x) || 0,
      y: Number(note.y) || 0,
      color: color ?? "yellow",
      rotation: Number(note.rotation) || 0,
    },
  ];
}

export const parseNotes = (saved: unknown): Note[] =>
  Array.isArray(saved) ? saved.flatMap(parseNote) : DEFAULT_NOTES;

export const loadNotes = () => parseNotes(readStorage(STORAGE_KEY));

export const saveNotes = (notes: Note[]) => writeStorage(STORAGE_KEY, notes);

export function notesToMarkdown(notes: Note[]): string {
  const sections = notes.map((note, index) => {
    const text = note.text.trim();
    const title = text.split(/\r?\n/)[0] || `Untitled note ${index + 1}`;

    return [
      `## ${title}`,
      "",
      text || "_Blank note_",
      "",
      `- Position: ${Math.round(note.x)}, ${Math.round(note.y)}`,
      `- Color: ${note.color}`,
    ].join("\n");
  });

  return `# Sticky Notes\n\n${sections.join("\n\n")}\n`;
}
