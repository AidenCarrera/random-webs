import { readView } from "./location";

// Written like links, so new ones can be copied from the address bar.
const LINKS = {
  "Seahorse Valley": "#-0.7436438870371587,0.13182590420531198,3000",
  "Elephant Valley": "#0.2925,0.0149,210",
  "Triple Spirals": "#-0.0582,0.6692,330",
  "Baby Mandelbrot": "#-0.1597,1.0338,110",
  "Coral Reef": "#-0.7387573604875551,0.1384223608206617,3e6",
  "Dark Suns": "#-1.765005454612943793619036,0.009529821923480050008143,1e6",
  Whirlpool:
    "#-0.738757360487555157550771730306,0.138422360820661769466588806451,1.6e19",
  "Dragon Julia": "#0,0,1.1,-0.8,0.156",
  "Rabbit Julia": "#0,0,1,-0.1226,0.7449",
  "Lightning Julia": "#0,0,1,-0.16,1.04",
};

export const LANDMARKS = Object.entries(LINKS).map(([name, link]) => ({
  name,
  view: readView(link)!,
}));

export type Landmark = (typeof LANDMARKS)[number];
