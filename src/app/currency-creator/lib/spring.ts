/** A number on its way to another one. */
export class Spring {
  speed = 0;
  target: number;

  constructor(public value: number) {
    this.target = value;
  }

  step(seconds: number, stiffness: number, damping: number) {
    const pull = (this.target - this.value) * stiffness;
    this.speed += (pull - this.speed * damping) * seconds;
    this.value += this.speed * seconds;
  }
}
