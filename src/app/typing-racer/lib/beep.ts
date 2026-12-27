const VOLUME = 0.12;
let context: AudioContext | undefined;

/** The first one has to follow a click, which is when browsers allow sound. */
export function beep(frequency: number, seconds: number) {
  context ??= new AudioContext();
  void context.resume();

  const oscillator = context.createOscillator();
  const volume = context.createGain();
  const now = context.currentTime;
  oscillator.frequency.value = frequency;
  volume.gain.setValueAtTime(VOLUME, now);
  volume.gain.exponentialRampToValueAtTime(0.001, now + seconds);
  oscillator.connect(volume).connect(context.destination);
  oscillator.start(now);
  oscillator.stop(now + seconds);
}
