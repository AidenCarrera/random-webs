// Life-like rules packed into 18 bits: bit n means "a dead cell with n live
// neighbors is born", and bit 9 + n means "a live cell with n survives".

export type Rule = number;

export const NEIGHBOR_COUNTS = [0, 1, 2, 3, 4, 5, 6, 7, 8];

export const birthBit = (n: number) => 1 << n;
export const survivalBit = (n: number) => 1 << (9 + n);

const ALL_RULE_BITS = (1 << 18) - 1;

const digits = (mask: number) =>
  NEIGHBOR_COUNTS.filter((n) => mask & (1 << n)).join("");

/** Golly notation, such as "B3/S23". An empty half stays as a bare letter. */
export const ruleString = (rule: Rule) =>
  `B${digits(rule & 0x1ff)}/S${digits(rule >>> 9)}`;

/** Reads "B3/S23", "b3s23" or "B3S23". Returns null for anything else. */
export function parseRule(text: string): Rule | null {
  const match = /^B([0-8]*)\/?S([0-8]*)$/i.exec(text.trim());
  if (!match) return null;
  let rule = 0;
  for (const digit of match[1]) rule |= birthBit(Number(digit));
  for (const digit of match[2]) rule |= survivalBit(Number(digit));
  return rule;
}

/**
 * Rules with B0 but not S8 flip every empty cell on, then off again, every
 * generation. Like Golly, we show odd generations inverted so the board
 * doesn't strobe, which takes a second rule for odd generations.
 * Returns the rules for [even, odd] generations.
 */
export function phaseRules(rule: Rule): [Rule, Rule] {
  if (!(rule & birthBit(0)) || rule & survivalBit(8)) return [rule, rule];

  let odd = 0;
  for (const n of NEIGHBOR_COUNTS) {
    if (rule & survivalBit(8 - n)) odd |= birthBit(n);
    if (rule & birthBit(8 - n)) odd |= survivalBit(n);
  }
  return [~rule & ALL_RULE_BITS, odd];
}
