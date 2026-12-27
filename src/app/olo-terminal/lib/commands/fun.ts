import { ADVICE, FORTUNES, JOKES } from "../phrases";
import type { Commands } from "./command";

const COW = String.raw`
   ^__^
   (oo)\_______
   (__)\       )\/\
       ||----w |
       ||     ||`;

const GHOST = `
   .-.
  (o o) (scary)
  | O \\
   \\   \\
    \`~~~'`;

const BUBBLE_WIDTH = 30;

const pickRandom = (phrases: string[]) =>
  phrases[Math.floor(Math.random() * phrases.length)];

function drawBubble(text: string, [left, right]: string, art: string) {
  const lines = text
    .match(new RegExp(`.{1,${BUBBLE_WIDTH}}(\\s|$)|\\S{${BUBBLE_WIDTH}}`, "g"))!
    .map((line) => line.trimEnd());
  const width = Math.max(...lines.map((line) => line.length));

  return [
    `     ${"_".repeat(width + 2)}`,
    ...lines.map((line) => `    ${left} ${line.padEnd(width)} ${right}`),
    `     ${"-".repeat(width + 2)}${art}`,
  ].join("\n");
}

export const funCommands: Commands = {
  joke: {
    description: "Read a developer joke",
    run: () => pickRandom(JOKES),
  },

  advice: {
    description: "Get a bit of guidance",
    run: () => pickRandom(ADVICE),
  },

  fortune: {
    description: "Reveal your future",
    run: () => pickRandom(FORTUNES),
  },

  cowsay: {
    usage: "[text...]",
    description: "Speak through a cow",
    run: ({ args, input }) =>
      drawBubble(args.join(" ") || input || "Moo", "<>", COW),
  },

  ghostsay: {
    usage: "[text...]",
    description: "Speak through a ghost",
    run: ({ args, input }) =>
      drawBubble(args.join(" ") || input || "boo!", "()", GHOST),
  },

  fix: { run: () => "1 bug fixed.\n3 new bugs created :(." },

  vim: { run: () => "Nobody has ever found the way out. Request denied." },
};
