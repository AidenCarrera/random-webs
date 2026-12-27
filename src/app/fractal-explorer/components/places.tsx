import { useState } from "react";

import { LANDMARKS, type Landmark } from "../lib/landmarks";
import { Renderer } from "../lib/renderer";
import { toStyle, type Settings } from "../lib/settings";
import styles from "../styles.module.css";

const THUMBNAIL_PIXELS = 160;
function drawThumbnails(settings: Settings) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = THUMBNAIL_PIXELS;
  const renderer = new Renderer(canvas);
  const thumbnails = LANDMARKS.map(({ view }) => {
    renderer.renderSmoothly(view, toStyle(settings));
    return canvas.toDataURL("image/webp");
  });
  // Browsers only allow a few contexts at a time, and drop the oldest first.
  canvas
    .getContext("webgl2")
    ?.getExtension("WEBGL_lose_context")
    ?.loseContext();
  return thumbnails;
}

type PlacesProps = {
  settings: Settings;
  onVisit: (landmark: Landmark) => void;
};

export function Places({ settings, onVisit }: PlacesProps) {
  const [thumbnails] = useState(() => drawThumbnails(settings));

  return (
    <div role="group" aria-label="Places" className={styles.places}>
      {LANDMARKS.map((landmark, index) => (
        <button
          key={landmark.name}
          type="button"
          onClick={() => onVisit(landmark)}
        >
          {/* A drawing made in the browser has nothing to optimize. */}
          {/* oxlint-disable-next-line nextjs/no-img-element */}
          <img src={thumbnails[index]} alt="" />
          {landmark.name}
        </button>
      ))}
    </div>
  );
}
