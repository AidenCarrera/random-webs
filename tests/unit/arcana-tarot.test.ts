import { existsSync } from "node:fs";

import { beforeEach, expect, it } from "vitest";

import { TAROT_CARDS } from "../../src/app/arcana-tarot/data/cards";
import { shuffle } from "../../src/app/arcana-tarot/lib/shuffle";
import { seedRandom } from "./seeded-random";

beforeEach(() => seedRandom(1));

it("shuffles every card into a new place, without losing any", () => {
  const deck = shuffle(TAROT_CARDS);
  expect(new Set(deck)).toEqual(new Set(TAROT_CARDS));
  expect(deck).toHaveLength(22);
  expect(deck).not.toEqual(TAROT_CARDS);
});

it("has a picture for every card", () => {
  for (const index of TAROT_CARDS.keys()) {
    const file = String(index).padStart(2, "0");
    expect(existsSync(`public/arcana-tarot/${file}.webp`)).toBe(true);
  }
});
