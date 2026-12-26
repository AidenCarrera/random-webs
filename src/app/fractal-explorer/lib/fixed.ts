// Doubles run out of digits near 10^15 times zoom, so places are BigInts that
// count steps of 2^-160.
const BITS = 160;

export function fromNumber(value: number) {
  if (value === 0) return 0n;
  // Scaled up until the last bit of the double is part of the whole number.
  const shift = 52 - Math.floor(Math.log2(Math.abs(value)));
  const whole = BigInt(Math.round(value * 2 ** shift));
  return shift < BITS
    ? whole << BigInt(BITS - shift)
    : whole >> BigInt(shift - BITS);
}

export const toNumber = (value: bigint) => Number(value) / 2 ** BITS;

export const multiply = (a: bigint, b: bigint) => (a * b) >> BigInt(BITS);

/** Reads numbers such as -0.75, or returns null. */
export function fromDecimal(text: string) {
  const match = /^(-?)(\d{1,3})(?:\.(\d{1,60}))?$/.exec(text);
  if (!match) return null;
  const [, sign, whole, digits = ""] = match;
  const value =
    (BigInt(whole + digits) << BigInt(BITS)) / 10n ** BigInt(digits.length);
  return sign ? -value : value;
}

export function toDecimal(value: bigint, digits: number) {
  const size = value < 0n ? -value : value;
  const scaled = (size * 10n ** BigInt(digits)) >> BigInt(BITS);
  const text = scaled.toString().padStart(digits + 1, "0");
  const sign = value < 0n && scaled > 0n ? "-" : "";
  return `${sign}${text.slice(0, -digits)}.${text.slice(-digits)}`;
}
