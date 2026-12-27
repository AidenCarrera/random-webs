"use client";

import { X } from "lucide-react";
import localFont from "next/font/local";
import { useState } from "react";

import { Clouds } from "./components/clouds";
import { Controls } from "./components/controls";
import { RainCanvas } from "./components/rain-canvas";
import {
  CATEGORIES,
  CATEGORY_NAMES,
  getForecast,
  getMood,
  type CategoryName,
} from "./lib/categories";
import type { Weather } from "./lib/rain";
import styles from "./styles.module.css";

const fredoka = localFont({
  src: "../../../public/fonts/fredoka-variable-latin.woff2",
  weight: "300 700",
});

/** Splits by what looks like one character, so joined emojis stay whole. */
const splitCharacters = (text: string) =>
  Array.from(
    new Intl.Segmenter().segment(text),
    ({ segment }) => segment,
  ).filter((character) => character.trim());

export default function EmojiRain() {
  const [selected, setSelected] = useState<CategoryName[]>(["money"]);
  const [ownText, setOwnText] = useState("");
  const [weather, setWeather] = useState<Weather>({
    amount: 0.2,
    speed: 1,
    wind: 0,
    isPiling: false,
  });
  const [isHintOpen, setIsHintOpen] = useState(true);

  const own = splitCharacters(ownText);
  const isOwn = own.length > 0;
  const isRainbow = !isOwn && selected.length === CATEGORY_NAMES.length;
  const mood = getMood(selected);
  const forecast = isOwn ? ownText : getForecast(selected);

  return (
    <main
      className={`${fredoka.className} ${styles.root}`}
      data-dark={mood.isDark || isRainbow || undefined}
      data-rainbow={isRainbow || undefined}
      style={
        {
          "--sky-top": mood.sky[0],
          "--sky-bottom": mood.sky[1],
          "--ink": mood.ink,
          "--accent": mood.accent,
          "--storm": weather.amount,
        } as React.CSSProperties
      }
    >
      <div aria-hidden="true" className={styles.rainbow} />
      <Clouds />
      <RainCanvas
        emojis={isOwn ? [own] : selected.map((name) => CATEGORIES[name].emojis)}
        weather={weather}
        color={mood.accent}
      />

      <h1 className={styles.headline}>
        Cloudy with a chance of{" "}
        <span key={isOwn ? "own" : forecast}>{forecast}</span>
      </h1>

      <div className={styles.bottom}>
        {isHintOpen && (
          <div className={styles.hint}>
            <p>Hold anywhere to open an umbrella.</p>
            <button
              type="button"
              aria-label="Close hint"
              onClick={() => setIsHintOpen(false)}
            >
              <X size={16} />
            </button>
          </div>
        )}
        <Controls
          selected={selected}
          onSelect={(next) => {
            setSelected(next);
            setOwnText("");
          }}
          ownText={ownText}
          isOwn={isOwn}
          onOwnTextChange={setOwnText}
          weather={weather}
          onWeatherChange={setWeather}
        />
      </div>
    </main>
  );
}
