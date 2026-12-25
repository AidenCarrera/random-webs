export const ROOM_WIDTH = 320;
export const ROOM_HEIGHT = 180;

export const WEATHERS = ["clear", "rain", "snow"] as const;
export type Weather = (typeof WEATHERS)[number];

/** Measured in pixels of the art, from its top left corner. */
export type Point = { x: number; y: number };
export type Lamp = Point & { size: number };

export type Room = {
  id: string;
  name: string;
  /** What it's like outside until someone changes it. */
  weather: Weather;
  /** The light that's left with the lamps off. They add their size. */
  daylight: number;
  lamps: Lamp[];
  hotDrinks: Point[];
  /** Where the cat sits. */
  cat: Point;
};

export const ROOMS: Room[] = [
  {
    id: "day-1",
    name: "Cozy Café",
    weather: "clear",
    daylight: 12,
    lamps: [
      { x: 262, y: 60, size: 24 },
      { x: 228, y: 78, size: 10 },
      { x: 105, y: 29, size: 8 },
      { x: 194, y: 8, size: 8 },
    ],
    hotDrinks: [
      { x: 299, y: 126 },
      { x: 270, y: 137 },
      { x: 277, y: 133 },
    ],
    cat: { x: 249, y: 147 },
  },
  {
    id: "day-2",
    name: "Greenhouse Café",
    weather: "clear",
    daylight: 12,
    lamps: [
      { x: 94, y: 22, size: 12 },
      { x: 267, y: 52, size: 13 },
      { x: 180, y: 114, size: 10 },
    ],
    hotDrinks: [
      { x: 157, y: 125 },
      { x: 150, y: 139 },
      { x: 177, y: 144 },
    ],
    cat: { x: 41, y: 133 },
  },
  {
    id: "day-3",
    name: "Coffee Roastery",
    weather: "clear",
    daylight: 12,
    lamps: [
      { x: 90, y: 25, size: 14 },
      { x: 136, y: 31, size: 14 },
      { x: 193, y: 31, size: 14 },
    ],
    hotDrinks: [
      { x: 281, y: 125 },
      { x: 103, y: 153 },
      { x: 78, y: 115 },
    ],
    cat: { x: 209, y: 121 },
  },
  {
    id: "night-1",
    name: "Quiet Café",
    weather: "clear",
    daylight: 4,
    lamps: [
      { x: 71, y: 38, size: 12 },
      { x: 148, y: 38, size: 12 },
      { x: 246, y: 38, size: 12 },
    ],
    hotDrinks: [],
    cat: { x: 82, y: 131 },
  },
  {
    id: "night-2",
    name: "Neon Street Café",
    weather: "clear",
    daylight: 4,
    lamps: [
      { x: 56, y: 27, size: 10 },
      { x: 262, y: 27, size: 10 },
      { x: 50, y: 105, size: 11 },
      { x: 255, y: 131, size: 6 },
    ],
    hotDrinks: [],
    cat: { x: 150, y: 122 },
  },
  {
    id: "rain-1",
    name: "Rainy Window Corner",
    weather: "rain",
    daylight: 4,
    lamps: [
      { x: 56, y: 20, size: 18 },
      { x: 250, y: 25, size: 17 },
      { x: 54, y: 98, size: 15 },
      { x: 250, y: 97, size: 15 },
    ],
    hotDrinks: [{ x: 270, y: 128 }],
    cat: { x: 161, y: 139 },
  },
  {
    id: "rain-2",
    name: "Rainy Street View",
    weather: "rain",
    daylight: 4,
    lamps: [
      { x: 123, y: 27, size: 20 },
      { x: 163, y: 40, size: 11 },
      { x: 247, y: 22, size: 14 },
      { x: 37, y: 105, size: 11 },
      { x: 217, y: 104, size: 14 },
    ],
    hotDrinks: [
      { x: 148, y: 136 },
      { x: 226, y: 156 },
    ],
    cat: { x: 178, y: 146 },
  },
  {
    id: "rain-3",
    name: "Midnight Rain Bistro",
    weather: "rain",
    daylight: 4,
    lamps: [
      { x: 54, y: 24, size: 12 },
      { x: 17, y: 40, size: 13 },
      { x: 266, y: 92, size: 16 },
    ],
    hotDrinks: [
      { x: 77, y: 129 },
      { x: 86, y: 127 },
    ],
    cat: { x: 134, y: 124 },
  },
];
