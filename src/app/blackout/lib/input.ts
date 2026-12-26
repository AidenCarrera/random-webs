import type { Controls } from "./survey";

const push = (isMore: boolean, isLess: boolean) =>
  Number(isMore) - Number(isLess);

/** What the visitor is holding down, on any kind of device. */
export class Input {
  /** Keys by where they are on the keyboard. */
  private keys = new Set<string>();
  private isTriggerHeld = false;
  private stick = { x: 0, y: 0 };

  pressKey(code: string) {
    this.keys.add(code);
  }

  releaseKey(code: string) {
    this.keys.delete(code);
  }

  holdTrigger(isHeld: boolean) {
    this.isTriggerHeld = isHeld;
  }

  /** Moves the on-screen stick, from -1 to 1 on each axis. */
  pushStick(x: number, y: number) {
    this.stick = { x, y };
  }

  releaseAll() {
    this.keys.clear();
    this.holdTrigger(false);
    this.pushStick(0, 0);
  }

  private isDown(...codes: string[]) {
    return codes.some((code) => this.keys.has(code));
  }

  read(spread: number): Controls {
    const forward = this.isDown("KeyW", "ArrowUp");
    const back = this.isDown("KeyS", "ArrowDown");
    return {
      forward: push(forward, back) - this.stick.y,
      strafe: push(this.isDown("KeyD"), this.isDown("KeyA")) + this.stick.x,
      turn: push(this.isDown("ArrowRight"), this.isDown("ArrowLeft")),
      isRunning: this.isDown("ShiftLeft", "ShiftRight"),
      isScanning: this.isTriggerHeld || this.isDown("Space"),
      spread,
    };
  }
}
