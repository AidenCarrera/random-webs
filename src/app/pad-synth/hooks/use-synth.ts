import { useEffect, useRef, useState } from "react";

import type { Division, Sound } from "../lib/sound";
import { Synth } from "../lib/synth";

type SynthOptions = {
  isOn: boolean;
  sound: Sound;
  notes: string[];
  /** How fast to cycle through the notes, or null to play them together. */
  arpRate: Division | null;
};

/** Plays the notes while on. Returns the ones that are sounding right now. */
export function useSynth({ isOn, sound, notes, arpRate }: SynthOptions) {
  const synthRef = useRef<Synth>(null);
  const [arpNote, setArpNote] = useState("");

  useEffect(() => {
    if (!isOn) return;

    const synth = new Synth(setArpNote);
    synthRef.current = synth;
    return () => {
      synthRef.current = null;
      synth.dispose();
    };
  }, [isOn]);

  useEffect(() => {
    synthRef.current?.setSound(sound);
  }, [isOn, sound]);

  useEffect(() => {
    synthRef.current?.play(notes, arpRate);
  }, [isOn, notes, arpRate]);

  return arpRate ? notes.filter((note) => note === arpNote) : notes;
}
