import { fromDecimal, toDecimal } from "./fixed";
import type { Place } from "./orbit";
import { MAX_ZOOM, MIN_ZOOM, type View } from "./view";

const SEED_DIGITS = 20;

const readPlace = (x = "", y = ""): Place | null => {
  const [real, imaginary] = [fromDecimal(x), fromDecimal(y)];
  return real === null || imaginary === null ? null : { x: real, y: imaginary };
};

const writePlace = ({ x, y }: Place, digits: number) =>
  `${toDecimal(x, digits)},${toDecimal(y, digits)}`;

/** Enough digits to tell neighboring pixels apart. */
const getDigits = (zoom: number) =>
  Math.ceil(Math.log10(Math.max(1, zoom))) + 4;

/** Reads a link such as #-0.75,0.1,2000, with a seed after it for Julia sets. */
export function readView(hash: string): View | null {
  const [x, y, zoom, seedX, seedY] = hash.slice(1).split(",");
  const center = readPlace(x, y);
  const amount = Number(zoom);
  if (!center || !(amount >= MIN_ZOOM && amount <= MAX_ZOOM)) return null;
  return { center, zoom: amount, seed: readPlace(seedX, seedY) };
}

export function writeView({ center, zoom, seed }: View) {
  const place = writePlace(center, getDigits(zoom));
  const link = `#${place},${zoom.toPrecision(3)}`;
  return seed ? `${link},${writePlace(seed, SEED_DIGITS)}` : link;
}
