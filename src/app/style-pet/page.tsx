"use client";

import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import { downloadBlob } from "@/lib/canvasExport";
import { isTypingTarget } from "@/lib/keyboard";

import { KEYS, type Button } from "./lib/buttons";
import { Console } from "./lib/console";
import { Handheld } from "./lib/handheld/handheld";
import { BACKGROUNDS, NEW_PET, restorePet } from "./lib/pet";
import { petStore, serializePet } from "./lib/pet-store";
import { unlockSound } from "./lib/synth";
import styles from "./styles.module.css";

const BUTTONS: [Button, string][] = [
  ["UP", "Up"],
  ["LEFT", "Left"],
  ["RIGHT", "Right"],
  ["DOWN", "Down"],
  ["B", "B"],
  ["A", "A"],
  ["SELECT", "Select"],
  ["START", "Start"],
];

function exportSave() {
  const save = new Blob([serializePet(petStore.get())], {
    type: "application/json",
  });
  downloadBlob(save, "style-pet-save.json");
}

export default function StylePet() {
  const pet = useSyncExternalStore(
    petStore.subscribe,
    petStore.get,
    () => NEW_PET,
  );
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const handheldRef = useRef<Handheld>(null);
  const consoleRef = useRef<Console>(null);
  const [status, setStatus] = useState("");
  const [hasFailed, setHasFailed] = useState(false);

  useEffect(() => {
    const device = new Console({
      files: { save: exportSave, choose: () => fileRef.current!.click() },
      onStatus: setStatus,
    });
    consoleRef.current = device;
    try {
      handheldRef.current = new Handheld({
        canvas: canvasRef.current!,
        console: device,
        isCalm: matchMedia("(prefers-reduced-motion: reduce)").matches,
      });
    } catch (error) {
      console.error(error);
      queueMicrotask(() => setHasFailed(true));
    }
    return () => {
      handheldRef.current?.close();
      handheldRef.current = null;
    };
  }, []);

  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (isTypingTarget(event.target)) return;
    // Focused buttons and links handle these themselves.
    const isClick = event.key === "Enter" || event.key === " ";
    const isOnControl =
      event.target instanceof Element && event.target.closest("a, button");
    if (isClick && isOnControl) return;

    if (consoleRef.current?.type(event.key)) return event.preventDefault();
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (key === "f" && !event.repeat) handheldRef.current?.flip();
    const button = KEYS[key];
    if (!button) return;
    event.preventDefault();
    if (!event.repeat) handheldRef.current?.press(button, event.code);
  });

  useEffect(() => {
    const handleKeyUp = ({ code }: KeyboardEvent) =>
      handheldRef.current?.release(code);
    const letGo = () => handheldRef.current?.releaseAll();
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", letGo);
    // Touches only allow sound once they end.
    const events = ["mousedown", "pointerup", "keydown"] as const;
    for (const name of events)
      window.addEventListener(name, unlockSound, { capture: true });
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("blur", letGo);
      for (const name of events)
        window.removeEventListener(name, unlockSound, { capture: true });
    };
  }, []);

  const loadSave = async (file: File) => {
    try {
      const saved = restorePet(JSON.parse(await file.text()));
      if (!saved) throw new Error("Unsupported save version");
      petStore.update(saved);
      setStatus("Pet loaded");
      consoleRef.current?.openMenu();
      consoleRef.current?.play("levelUp");
    } catch (error) {
      console.warn("Could not load this Style Pet save:", error);
      setStatus("This file isn't a saved pet");
      consoleRef.current?.play("gone");
    }
  };

  /** Clicks from a keyboard or a screen reader come without a release. */
  const click = (button: Button) => {
    handheldRef.current?.press(button, "control");
    setTimeout(() => handheldRef.current?.release("control"), 90);
  };

  return (
    <main
      className={styles.root}
      style={
        { "--room": BACKGROUNDS[pet.backgroundColor] } as React.CSSProperties
      }
    >
      <h1 className="sr-only">Style Pet</h1>
      <canvas ref={canvasRef} aria-hidden="true" className={styles.canvas} />
      {hasFailed && (
        <p className={styles.failure}>
          This browser can&apos;t show the console. It needs WebGL 2.
        </p>
      )}

      {/* The console is a picture, so these stand in for its parts. */}
      <div className={styles.controls} role="group" aria-label="Console">
        {BUTTONS.map(([button, label]) => (
          <button key={button} type="button" onClick={() => click(button)}>
            {label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => handheldRef.current?.togglePower()}
        >
          Power
        </button>
        <button
          type="button"
          onClick={() => handheldRef.current?.swapCartridge()}
        >
          Next cartridge
        </button>
        <button type="button" onClick={() => handheldRef.current?.flip()}>
          Turn over
        </button>
      </div>
      <p role="status" className="sr-only">
        {status}
      </p>

      <input
        ref={fileRef}
        type="file"
        accept=".json,application/json"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          // Lets the same file be chosen again.
          event.target.value = "";
          if (file) void loadSave(file);
        }}
      />
    </main>
  );
}
