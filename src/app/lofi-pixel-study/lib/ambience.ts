export type Ambience = "rain" | "cafe" | "vinyl";

const LOOP_SECONDS = 30;
// The files run past the loop at both ends, away from the MP3 padding.
const LOOP_START = 0.5;

async function fetchSound(context: AudioContext, ambience: Ambience) {
  const response = await fetch(`/lofi-pixel-study/sounds/${ambience}.mp3`);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return context.decodeAudioData(await response.arrayBuffer());
}

/** Background sounds, each downloaded the first time it's turned up. */
export class AmbiencePlayer {
  private context = new AudioContext();
  private volumes = new Map<Ambience, GainNode>();

  setVolume(ambience: Ambience, volume: number) {
    let gain = this.volumes.get(ambience);
    if (!gain) {
      if (volume === 0) return;
      gain = new GainNode(this.context, { gain: 0 });
      gain.connect(this.context.destination);
      this.volumes.set(ambience, gain);
      void this.start(ambience, gain);
    }
    gain.gain.setTargetAtTime(volume, this.context.currentTime, 0.15);
  }

  private async start(ambience: Ambience, gain: GainNode) {
    try {
      const source = new AudioBufferSourceNode(this.context, {
        buffer: await fetchSound(this.context, ambience),
        loop: true,
        loopStart: LOOP_START,
        loopEnd: LOOP_START + LOOP_SECONDS,
      });
      source.connect(gain);
      source.start(0, LOOP_START);
    } catch (error) {
      console.error(`Failed to play the ${ambience} sound:`, error);
      // Forgotten, so turning it up again gives it another try.
      this.volumes.delete(ambience);
    }
  }

  close() {
    void this.context.close();
  }
}
