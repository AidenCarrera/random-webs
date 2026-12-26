const LETTERS = 26;

/** Swaps each letter by its place in the alphabet and keeps everything else. */
function mapLetters(
  text: string,
  move: (place: number, letterIndex: number) => number,
) {
  let index = 0;
  return text.replace(/[a-z]/gi, (letter) => {
    const start = (letter <= "Z" ? "A" : "a").charCodeAt(0);
    const place = move(letter.charCodeAt(0) - start, index++) % LETTERS;
    return String.fromCharCode(start + ((place + LETTERS) % LETTERS));
  });
}

export const toCaesar = (text: string, shift: number) =>
  mapLetters(text, (place) => place + shift);

/** Shifts by each letter of the key in turn. A direction of -1 undoes it. */
export function toVigenere(text: string, key: string, direction: 1 | -1 = 1) {
  const shifts = [...key.toUpperCase().replace(/[^A-Z]/g, "")].map(
    (letter) => letter.charCodeAt(0) - 65,
  );
  if (shifts.length === 0) return text;
  return mapLetters(
    text,
    (place, index) => place + direction * shifts[index % shifts.length],
  );
}

/** Reverses whole characters, so accents and emoji survive. */
const reverse = (text: string) =>
  Array.from(new Intl.Segmenter().segment(text), ({ segment }) => segment)
    .reverse()
    .join("");

/** Doing it again undoes it, like ROT47. */
export function toAtbash(text: string, isReversed: boolean) {
  const mirrored = mapLetters(text, (place) => LETTERS - 1 - place);
  return isReversed ? reverse(mirrored) : mirrored;
}

export const toRot47 = (text: string) =>
  text.replace(/[!-~]/g, (character) =>
    String.fromCharCode(33 + ((character.charCodeAt(0) - 33 + 47) % 94)),
  );
