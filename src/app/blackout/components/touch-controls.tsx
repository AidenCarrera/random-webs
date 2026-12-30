import { useDragToLook } from "../hooks/use-drag-to-look";
import type { Input } from "../lib/input";
import styles from "../styles.module.css";

const clamp = (value: number) => Math.max(-1, Math.min(1, value));

type TouchControlsProps = {
  input: Input;
  onLook: (turn: number, tilt: number) => void;
  onPulse: () => void;
  onPause: () => void;
};

/** A stick for the left thumb and buttons for the right one. */
export function TouchControls({
  input,
  onLook,
  onPulse,
  onPause,
}: TouchControlsProps) {
  const { startDrag, drag } = useDragToLook(onLook);

  const pushStick = ({
    currentTarget,
    clientX,
    clientY,
  }: React.PointerEvent) => {
    const { x, y, width, height } = currentTarget.getBoundingClientRect();
    input.pushStick(
      clamp(((clientX - x) / width) * 2 - 1),
      clamp(((clientY - y) / height) * 2 - 1),
    );
  };
  const releaseStick = () => input.pushStick(0, 0);
  const releaseTrigger = () => input.holdTrigger(false);

  return (
    <div className={styles.touch}>
      <div
        className={styles.stick}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          pushStick(event);
        }}
        onPointerMove={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) {
            pushStick(event);
          }
        }}
        onPointerUp={releaseStick}
        onPointerCancel={releaseStick}
      />
      <div className={styles.buttons}>
        {/* A second finger only presses, and never clicks. */}
        <button type="button" onPointerDown={onPause} onClick={onPause}>
          Pause
        </button>
        <button type="button" onPointerDown={onPulse} onClick={onPulse}>
          Pulse
        </button>
        <button
          type="button"
          className={styles.trigger}
          // The same thumb can aim while it scans.
          onPointerDown={(event) => {
            startDrag(event);
            input.holdTrigger(true);
          }}
          onPointerMove={drag}
          onPointerUp={releaseTrigger}
          onPointerCancel={releaseTrigger}
        >
          Scan
        </button>
      </div>
    </div>
  );
}
