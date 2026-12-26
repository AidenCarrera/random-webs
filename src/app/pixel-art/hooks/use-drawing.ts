import { useSyncExternalStore } from "react";

import { BLANK, drawingStore } from "../lib/drawing";

export const useDrawing = () =>
  useSyncExternalStore(drawingStore.subscribe, drawingStore.get, () => BLANK);
