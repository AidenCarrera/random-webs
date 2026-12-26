import { Minus, Plus } from "lucide-react";
import { useEffect, useRef } from "react";

import { drawFace, FACE_HEIGHT, FACE_WIDTH, type Crop } from "../lib/face";
import styles from "../styles.module.css";

const MAX_ZOOM = 5;
const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-10, 0],
  ArrowRight: [10, 0],
  ArrowUp: [0, -10],
  ArrowDown: [0, 10],
};

type PhotoFrameProps = {
  photo: ImageBitmap;
  crop: Crop;
  onChange: (crop: Crop) => void;
};

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** The photo in its oval, to drag into place. */
export function PhotoFrame({ photo, crop, onChange }: PhotoFrameProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dragRef = useRef<{ id: number; x: number; y: number }>(null);

  useEffect(() => {
    drawFace(canvasRef.current!.getContext("2d")!, photo, crop);
  }, [photo, crop]);

  const zoomBy = (factor: number) =>
    onChange({
      ...crop,
      zoom: Math.min(MAX_ZOOM, Math.max(1, crop.zoom * factor)),
    });

  const move = (dx: number, dy: number) => {
    const { clientWidth, clientHeight } = canvasRef.current!;
    const scale =
      Math.max(clientWidth / photo.width, clientHeight / photo.height) *
      crop.zoom;
    // How much of the photo sticks out of the frame each way.
    const spareX = photo.width * scale - clientWidth;
    const spareY = photo.height * scale - clientHeight;
    onChange({
      ...crop,
      x: spareX > 1 ? clamp(crop.x - dx / spareX) : crop.x,
      y: spareY > 1 ? clamp(crop.y - dy / spareY) : crop.y,
    });
  };

  return (
    <div className={styles.photo}>
      <canvas
        ref={canvasRef}
        width={FACE_WIDTH / 2}
        height={Math.round(FACE_HEIGHT / 2)}
        role="img"
        aria-label="Your photo. Drag it, or use the arrow keys, to move it."
        tabIndex={0}
        onPointerDown={(event) => {
          if (event.button !== 0 || dragRef.current) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          const { pointerId: id, clientX: x, clientY: y } = event;
          dragRef.current = { id, x, y };
        }}
        onPointerMove={(event) => {
          const last = dragRef.current;
          if (last?.id !== event.pointerId) return;
          const { pointerId: id, clientX: x, clientY: y } = event;
          dragRef.current = { id, x, y };
          move(x - last.x, y - last.y);
        }}
        onLostPointerCapture={() => {
          dragRef.current = null;
        }}
        onKeyDown={(event) => {
          const arrow = ARROWS[event.key];
          if (!arrow) return;
          event.preventDefault();
          move(...arrow);
        }}
      />
      <div>
        <button
          type="button"
          aria-label="Zoom photo out"
          disabled={crop.zoom <= 1}
          onClick={() => zoomBy(1 / 1.25)}
        >
          <Minus aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label="Zoom photo in"
          disabled={crop.zoom >= MAX_ZOOM}
          onClick={() => zoomBy(1.25)}
        >
          <Plus aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
