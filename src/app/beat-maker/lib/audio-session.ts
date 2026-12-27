type NavigatorWithSession = Navigator & { audioSession?: { type: string } };

/**
 * Tells iPhones what the sound is for. "playback" keeps playing with the ringer
 * switched off, and only "play-and-record" lets the microphone in.
 */
export function setAudioSession(type: "playback" | "play-and-record") {
  const { audioSession } = navigator as NavigatorWithSession;
  if (audioSession) audioSession.type = type;
}
