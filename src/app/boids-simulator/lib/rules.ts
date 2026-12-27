/** What makes a flock behave the way it does. */
export type Rules = {
  count: number;
  /** How many neighbors a boid keeps up with. */
  attention: number;
  vision: number;
  alignment: number;
  cohesion: number;
  separation: number;
  steering: number;
  minSpeed: number;
  maxSpeed: number;
};

type Parameter = {
  key: keyof Rules;
  label: string;
  min: number;
  max: number;
  step: number;
};

export const PARAMETERS: Parameter[] = [
  { key: "count", label: "Population", min: 100, max: 3000, step: 100 },
  { key: "vision", label: "Vision", min: 24, max: 140, step: 2 },
  { key: "attention", label: "Attention", min: 16, max: 160, step: 8 },
  { key: "alignment", label: "Alignment", min: 0, max: 2.5, step: 0.05 },
  { key: "cohesion", label: "Cohesion", min: 0, max: 2, step: 0.05 },
  { key: "separation", label: "Separation", min: 0, max: 3, step: 0.05 },
  { key: "steering", label: "Steering", min: 0.01, max: 0.12, step: 0.002 },
  { key: "minSpeed", label: "Min speed", min: 0.2, max: 10, step: 0.1 },
  { key: "maxSpeed", label: "Max speed", min: 0.5, max: 10, step: 0.1 },
];

export const PRESETS: Record<string, Rules> = {
  Relaxed: {
    count: 800,
    attention: 112,
    vision: 92,
    alignment: 1.55,
    cohesion: 0.5,
    separation: 1.5,
    steering: 0.044,
    minSpeed: 1.4,
    maxSpeed: 2.8,
  },
  Balanced: {
    count: 1000,
    attention: 96,
    vision: 72,
    alignment: 1.05,
    cohesion: 0.7,
    separation: 1.35,
    steering: 0.052,
    minSpeed: 1.6,
    maxSpeed: 3.4,
  },
  Frenzy: {
    count: 1500,
    attention: 64,
    vision: 48,
    alignment: 0.55,
    cohesion: 0.4,
    separation: 2.1,
    steering: 0.1,
    minSpeed: 2.4,
    maxSpeed: 5,
  },
  Rivers: {
    count: 1800,
    attention: 48,
    vision: 40,
    alignment: 2.4,
    cohesion: 0.9,
    separation: 0.9,
    steering: 0.06,
    minSpeed: 2.6,
    maxSpeed: 3.6,
  },
  Swarm: {
    count: 1200,
    attention: 40,
    vision: 58,
    alignment: 0.1,
    cohesion: 1.3,
    separation: 1.6,
    steering: 0.11,
    minSpeed: 1.8,
    maxSpeed: 4.2,
  },
  Drift: {
    count: 1400,
    attention: 80,
    vision: 64,
    alignment: 0.35,
    cohesion: 0.25,
    separation: 2.8,
    steering: 0.02,
    minSpeed: 0.4,
    maxSpeed: 1.2,
  },
};

export const changeRule = (rules: Rules, key: keyof Rules, value: number) => {
  const next = { ...rules, [key]: value };
  // The other end of the speed range gets dragged along.
  if (key === "minSpeed") next.maxSpeed = Math.max(next.maxSpeed, value);
  if (key === "maxSpeed") next.minSpeed = Math.min(next.minSpeed, value);
  return next;
};

/** Stays within what the presets use, because the extremes rarely flock. */
export function randomizeRules(): Rules {
  const rules = { ...PRESETS.Balanced };
  for (const { key, step } of PARAMETERS) {
    const values = Object.values(PRESETS).map((preset) => preset[key]);
    const min = Math.min(...values);
    const steps = Math.round((Math.max(...values) - min) / step);
    const value = min + Math.floor(Math.random() * (steps + 1)) * step;
    rules[key] = Number(value.toFixed(3));
  }
  const { minSpeed, maxSpeed } = rules;
  rules.minSpeed = Math.min(minSpeed, maxSpeed);
  rules.maxSpeed = Math.max(minSpeed, maxSpeed);
  return rules;
}
