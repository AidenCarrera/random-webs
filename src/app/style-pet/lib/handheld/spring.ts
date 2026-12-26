const MAX_STEP = 1 / 120;

export class Spring {
  value: number;
  target: number;
  speed = 0;

  constructor(
    value: number,
    private stiffness: number,
    private damping: number,
  ) {
    this.value = value;
    this.target = value;
  }

  /** Returns whether it is still moving. */
  update(seconds: number) {
    if (this.isResting) return false;
    for (let left = seconds; left > 0; left -= MAX_STEP) {
      const step = Math.min(left, MAX_STEP);
      const pull = (this.target - this.value) * this.stiffness;
      this.speed += (pull - this.speed * this.damping) * step;
      this.value += this.speed * step;
    }
    const isClose = Math.abs(this.target - this.value) < 0.0004;
    if (isClose && Math.abs(this.speed) < 0.004) {
      this.value = this.target;
      this.speed = 0;
    }
    return true;
  }

  get isResting() {
    return this.speed === 0 && this.value === this.target;
  }
}
