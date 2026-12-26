import type { ConverterId } from "./converters";

export type Method = {
  id: ConverterId;
  title: string;
  help: string;
  color: string;
};

const ENCODINGS: Method[] = [
  {
    id: "binary",
    title: "Binary",
    help: "Eight digits for every byte, each a 1 or a 0. It's how computers store everything.",
    color: "#ff5cf4",
  },
  {
    id: "hex",
    title: "Hexadecimal",
    help: "Two digits for every byte, counting from 0 to 9 and on from A to F.",
    color: "#3ce8ff",
  },
  {
    id: "base64",
    title: "Base64",
    help: "How files travel through email, using only characters that are safe to send.",
    color: "#ffa23d",
  },
  {
    id: "emoji",
    title: "Emoji",
    help: "Base64 in a better mood. Only this site can read it.",
    color: "#7dff6b",
  },
];

const CIPHERS: Method[] = [
  {
    id: "caesar",
    title: "Caesar",
    help: "Moves every letter along the alphabet. Turn the wheel to change how far.",
    color: "#ffe94a",
  },
  {
    id: "vigenere",
    title: "Vigenère",
    help: "Caesar with a password. Each letter of the key moves the text by a different amount.",
    color: "#b79bff",
  },
  {
    id: "atbash",
    title: "Atbash",
    help: "Flips the alphabet around, so A becomes Z and B becomes Y.",
    color: "#ff6161",
  },
  {
    id: "rot47",
    title: "ROT47",
    help: "Like Caesar, but numbers and symbols get mixed in too.",
    color: "#5aa9ff",
  },
];

export const METHODS = [...ENCODINGS, ...CIPHERS];
