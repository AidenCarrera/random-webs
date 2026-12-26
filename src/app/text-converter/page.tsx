"use client";

import localFont from "next/font/local";
import { Activity, useState } from "react";

import { Decrypt } from "./components/decrypt";
import { Encrypt } from "./components/encrypt";
import styles from "./styles.module.css";

const jetBrainsMono = localFont({
  src: "../../../public/fonts/jetbrains-mono-variable-latin.woff2",
  weight: "100 800",
});

const MODES = [
  { name: "Encrypt", View: Encrypt },
  { name: "Decrypt", View: Decrypt },
];

export default function TextConverter() {
  const [mode, setMode] = useState("Encrypt");

  return (
    <main className={`${jetBrainsMono.className} ${styles.root}`}>
      <header>
        <h1>TEXT_CONVERTER</h1>
        <div role="group" aria-label="Mode" className={styles.modes}>
          {MODES.map(({ name }) => (
            <button
              key={name}
              type="button"
              aria-pressed={name === mode}
              onClick={() => setMode(name)}
            >
              {name}
            </button>
          ))}
        </div>
      </header>

      {/* Both keep what was typed while the other one is open. */}
      {MODES.map(({ name, View }) => (
        <Activity key={name} mode={name === mode ? "visible" : "hidden"}>
          <View />
        </Activity>
      ))}
    </main>
  );
}
