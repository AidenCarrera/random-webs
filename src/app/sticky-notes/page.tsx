"use client";

import localFont from "next/font/local";
import { useSyncExternalStore } from "react";

import { Board } from "./components/board";
import styles from "./styles.module.css";

const kalam = localFont({
  src: "../../../public/fonts/kalam-400-latin.woff2",
});

const neverChanges = () => () => {};

export default function StickyNotes() {
  // The board reads saved notes from localStorage, so it only renders here.
  const isBrowser = useSyncExternalStore(
    neverChanges,
    () => true,
    () => false,
  );

  return (
    <main className={`${kalam.className} ${styles.root}`}>
      <h1 className="sr-only">Sticky Notes</h1>
      {isBrowser && <Board />}
    </main>
  );
}
