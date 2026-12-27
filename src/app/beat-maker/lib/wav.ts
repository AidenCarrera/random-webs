const HEADER_BYTES = 44;
const BYTES_PER_SAMPLE = 2;

/** Packs both sides into a 16-bit WAV file. */
export function encodeWav(
  left: Float32Array,
  right: Float32Array,
  sampleRate: number,
) {
  const frameBytes = 2 * BYTES_PER_SAMPLE;
  const dataBytes = left.length * frameBytes;
  const view = new DataView(new ArrayBuffer(HEADER_BYTES + dataBytes));
  const writeText = (offset: number, text: string) =>
    [...text].forEach((letter, i) =>
      view.setUint8(offset + i, letter.charCodeAt(0)),
    );

  writeText(0, "RIFF");
  view.setUint32(4, HEADER_BYTES - 8 + dataBytes, true);
  writeText(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 2, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * frameBytes, true);
  view.setUint16(32, frameBytes, true);
  view.setUint16(34, BYTES_PER_SAMPLE * 8, true);
  writeText(36, "data");
  view.setUint32(40, dataBytes, true);

  let offset = HEADER_BYTES;
  for (let i = 0; i < left.length; i++) {
    for (const value of [left[i], right[i]]) {
      view.setInt16(offset, Math.max(-1, Math.min(1, value)) * 32767, true);
      offset += BYTES_PER_SAMPLE;
    }
  }
  return new Blob([view], { type: "audio/wav" });
}
