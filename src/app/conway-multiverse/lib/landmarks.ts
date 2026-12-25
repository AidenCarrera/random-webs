import { parseRule, type Rule } from "./rules";

const landmark = (name: string, rule: string, note: string) => ({
  name,
  rule: parseRule(rule)!,
  note,
});

/** Universes that people have explored and named. */
export const LANDMARKS = [
  landmark(
    "Conway's Life",
    "B3/S23",
    "The original. Blocks, blinkers and gliders, balanced between order and chaos.",
  ),
  landmark(
    "Ant Colony",
    "B3/S234",
    "Survival at four lets dead ends hold, so a busy growth front leaves tunnels behind it.",
  ),
  landmark(
    "World on Fire",
    "B34/S23",
    "Birth at four means crowded interiors keep igniting. Nothing ever settles.",
  ),
  landmark(
    "Blinkers",
    "B345/S2",
    "Noise sizzles for a while, then dwindles to a few lonely blinkers.",
  ),
  landmark(
    "Life Light",
    "B3/S2",
    "Even the block can't survive here, so almost everything fizzles out.",
  ),
  landmark(
    "Maze",
    "B3/S12345",
    "Grows clean, branching mazes with short straightaways.",
  ),
  landmark(
    "Mazectric",
    "B3/S1234",
    "Mazes with long corridors. Add birth at 7 to release the mice.",
  ),
  landmark(
    "Life without Death",
    "B3/S012345678",
    "Once born, a cell never dies. Swiss cheese, and ladders that climb at c/3.",
  ),
  landmark(
    "Coral",
    "B3/S45678",
    "A slow, breathing border that eventually conquers the board.",
  ),
  landmark(
    "Lifeguard 2",
    "B3/S4567",
    "Coral without survival at eight. It slowly shrivels away.",
  ),
  landmark(
    "Assimilation",
    "B345/S4567",
    "Diamonds with a crackling, alternating border.",
  ),
  landmark("Bacteria", "B34/S456", "Squirms everywhere."),
  landmark(
    "Seeds",
    "B2/S",
    "Every cell dies after one generation, yet most patterns explode.",
  ),
  landmark(
    "34 Life",
    "B34/S34",
    "Once hoped to be a calmer Life, until big patterns turned out to explode.",
  ),
  landmark(
    "Gnarl",
    "B1/S1",
    "Birth at one neighbor makes every pattern explode.",
  ),
];

export const findLandmark = (rule: Rule) =>
  LANDMARKS.find((landmark) => landmark.rule === rule);
