import { useEffect, useState } from "react";

import {
  drawFace,
  FACE_HEIGHT,
  FACE_WIDTH,
  fadeToOval,
  toFaceMap,
  type Crop,
} from "../lib/face";
import type { Face } from "../lib/note";

export type Photo = { image: ImageBitmap; crop: Crop };

async function loadFace(face: Face) {
  const response = await fetch(`/currency-creator/${face}.webp`);
  return createImageBitmap(await response.blob());
}

/** Gets a portrait ready for engraving. */
export function useFaceMap(face: Face, photo: Photo | null) {
  const [map, setMap] = useState<Uint8Array | null>(null);

  useEffect(() => {
    let isStale = false;
    const prepare = async () => {
      const image = photo?.image ?? (await loadFace(face));
      if (isStale) return;
      const canvas = document.createElement("canvas");
      canvas.width = FACE_WIDTH;
      canvas.height = FACE_HEIGHT;
      const context = canvas.getContext("2d", { willReadFrequently: true })!;
      drawFace(context, image, photo?.crop ?? null);
      const { data } = context.getImageData(0, 0, FACE_WIDTH, FACE_HEIGHT);
      if (photo) fadeToOval(data);
      setMap(toFaceMap(data));
    };
    prepare().catch((error) =>
      console.error("Failed to engrave the portrait:", error),
    );
    return () => {
      isStale = true;
    };
  }, [face, photo]);

  return map;
}
