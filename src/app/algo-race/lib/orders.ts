export const SIZES = [10, 60, 250, 1000];

/** Values have to fit in a byte. Zero would leave nothing to see. */
export const MAX_VALUE = 255;
const MIN_VALUE = 12;

const randomInt = (max: number) => Math.floor(Math.random() * max);

const ramp = (size: number) =>
  Array.from({ length: size }, (_, index) =>
    Math.round(
      MIN_VALUE + (index / Math.max(1, size - 1)) * (MAX_VALUE - MIN_VALUE),
    ),
  );

type Order = {
  name: string;
  /** Bars for its picture. */
  picture: number[];
  create: (size: number) => number[];
};

/** The order things start in. It changes who wins more than anything else. */
export const ORDERS: Order[] = [
  {
    name: "Random",
    picture: [5, 2, 8, 3, 7, 1, 6, 4],
    create: (size) =>
      ramp(size).map(() => MIN_VALUE + randomInt(MAX_VALUE - MIN_VALUE + 1)),
  },
  {
    name: "Nearly sorted",
    picture: [1, 3, 2, 4, 5, 6, 8, 7],
    create: (size) => {
      const values = ramp(size);
      for (let i = randomInt(3); i + 3 < size; i += 4 + randomInt(4)) {
        const j = i + 1 + randomInt(3);
        [values[i], values[j]] = [values[j], values[i]];
      }
      return values;
    },
  },
  {
    name: "Reversed",
    picture: [8, 7, 6, 5, 4, 3, 2, 1],
    create: (size) => ramp(size).reverse(),
  },
  {
    name: "Few values",
    picture: [5, 2, 8, 5, 2, 8, 2, 5],
    create: (size) => {
      const steps = ramp(4);
      return ramp(size).map(() => steps[randomInt(steps.length)]);
    },
  },
];
