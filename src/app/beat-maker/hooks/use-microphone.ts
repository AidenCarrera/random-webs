import { useEffect, useRef, useState } from "react";

import { setAudioSession } from "../lib/audio-session.ts";

const MAX_MS = 60_000;

type MicrophoneOptions = {
  onRecord: (recording: Blob) => void;
  onError: (message: string) => void;
};

/** Records until it's told to stop, or for a minute at most. */
export function useMicrophone({ onRecord, onError }: MicrophoneOptions) {
  const recorder = useRef<MediaRecorder>(null);
  const [isRecording, setIsRecording] = useState(false);

  const stop = () => {
    if (recorder.current?.state === "recording") recorder.current.stop();
  };

  useEffect(() => stop, []);

  const start = async () => {
    setAudioSession("play-and-record");
    let stream: MediaStream;
    try {
      // Made for calls, these would swallow drums.
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });
    } catch {
      setAudioSession("playback");
      onError("The microphone isn't available. Check the browser's settings.");
      return;
    }
    const parts: Blob[] = [];
    const recording = new MediaRecorder(stream);
    recorder.current = recording;
    recording.ondataavailable = ({ data }) => parts.push(data);
    recording.onstop = () => {
      for (const track of stream.getTracks()) track.stop();
      setAudioSession("playback");
      setIsRecording(false);
      onRecord(new Blob(parts, { type: recording.mimeType }));
    };
    recording.start();
    setIsRecording(true);
    setTimeout(stop, MAX_MS);
  };

  return { isRecording, toggle: isRecording ? stop : () => void start() };
}
