import {
  bubbleSort,
  heapSort,
  insertionSort,
  mergeSort,
  quickSort,
  selectionSort,
  type Sort,
} from "./sorts";

export type Algorithm = {
  name: string;
  color: string;
  /** How the work grows with the number of items. */
  growth: string;
  idea: string;
  sort: Sort;
};

export const ALGORITHMS: Algorithm[] = [
  {
    name: "Bubble Sort",
    color: "#3b82f6",
    growth: "n²",
    idea: "Swaps neighbors until none are out of order.",
    sort: bubbleSort,
  },
  {
    name: "Selection Sort",
    color: "#10b981",
    growth: "n²",
    idea: "Looks for the smallest one left, every time.",
    sort: selectionSort,
  },
  {
    name: "Insertion Sort",
    color: "#f43f5e",
    growth: "n²",
    idea: "Slides each one back to where it belongs.",
    sort: insertionSort,
  },
  {
    name: "Quick Sort",
    color: "#8b5cf6",
    growth: "n log n, usually",
    idea: "Splits around one bar, again and again.",
    sort: quickSort,
  },
  {
    name: "Merge Sort",
    color: "#06b6d4",
    growth: "n log n",
    idea: "Zips short sorted runs into longer ones.",
    sort: mergeSort,
  },
  {
    name: "Heap Sort",
    color: "#f59e0b",
    growth: "n log n",
    idea: "Piles them up and keeps taking the biggest.",
    sort: heapSort,
  },
];
