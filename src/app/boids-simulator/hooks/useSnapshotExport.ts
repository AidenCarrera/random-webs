import type { RefObject } from "react";
import { useCallback, useEffect, useState } from "react";

import type { BoidsCanvasHandle, BoidsSnapshot } from "../types";

/** Captures the canvas as a PNG and keeps its object URL alive until dismissed. */
export function useSnapshotExport(
  canvasRef: RefObject<BoidsCanvasHandle | null>,
) {
  const [snapshot, setSnapshot] = useState<BoidsSnapshot | null>(null);

  const closeSnapshot = useCallback(() => {
    setSnapshot((current) => {
      if (current) URL.revokeObjectURL(current.imageSrc);
      return null;
    });
  }, []);

  useEffect(
    () => () => {
      if (snapshot) URL.revokeObjectURL(snapshot.imageSrc);
    },
    [snapshot],
  );

  const captureSnapshot = useCallback(async () => {
    const nextSnapshot = await canvasRef.current?.snapshot();
    if (!nextSnapshot) return;
    setSnapshot((current) => {
      if (current) URL.revokeObjectURL(current.imageSrc);
      return nextSnapshot;
    });
  }, [canvasRef]);

  return { captureSnapshot, closeSnapshot, snapshot };
}
