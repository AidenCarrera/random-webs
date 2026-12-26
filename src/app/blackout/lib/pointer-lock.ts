// Phones have no pointer to lock, so either function can be missing.

export function lockPointer(canvas: HTMLCanvasElement) {
  if (!window.matchMedia("(pointer: fine)").matches) return;
  // Browsers refuse for a moment after Esc. Clicking the view tries again.
  // Older ones return nothing instead of a promise.
  void Promise.resolve(canvas.requestPointerLock?.()).catch(() => {});
}

export const unlockPointer = () => document.exitPointerLock?.();
