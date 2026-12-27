"use client";

import { Camera, Coffee, Settings, Volume2, VolumeX, X } from "lucide-react";
import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import { ExportPreviewModal } from "@/components/ExportPreviewModal";

import { useSound } from "../hooks/use-sound";
import { isNight, SANDS } from "../lib/look";
import { createPostcard } from "../lib/postcard";
import type { Stage } from "../lib/stage";
import { gardenStore } from "../lib/store";
import { DEFAULT_OPTIONS, TOOL_NAMES, TOOLS, type Tool } from "../lib/tools";
import styles from "../styles.module.css";
import { Dock } from "./dock";
import { GardenCanvas } from "./garden-canvas";
import { IconButton } from "./icon-button";
import { SettingsPanel } from "./settings-panel";

export function ZenGarden() {
  const { garden, look, past, future } = useSyncExternalStore(
    gardenStore.subscribe,
    gardenStore.get,
    gardenStore.getServer,
  );
  const titleRef = useRef<HTMLHeadingElement>(null);
  const [stage, setStage] = useState<Stage | null>(null);
  const [hasFailed, setHasFailed] = useState(false);
  const [tool, setTool] = useState<Tool>("plant");
  const [options, setOptions] = useState(DEFAULT_OPTIONS);
  const [isResting, setIsResting] = useState(false);
  const [picture, setPicture] = useState<string | null>(null);
  const sound = useSound(garden, look);

  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.key === "Escape") setIsResting(false);
    if (picture || isResting || event.altKey) return;
    const key = event.key.toLowerCase();
    if (!event.ctrlKey && !event.metaKey) {
      // Sliders keep the focus after a drag, but have no use for numbers.
      const picked = TOOL_NAMES[Number(key) - 1];
      if (picked) setTool(picked);
      return;
    }
    if (key !== "z" && key !== "y") return;
    event.preventDefault();
    if (key === "y" || event.shiftKey) gardenStore.redo();
    else gardenStore.undo();
  });

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const takePicture = () => {
    if (!stage) return;
    const { fontFamily } = getComputedStyle(titleRef.current!);
    const photo = stage.takePicture();
    setPicture(createPostcard(photo, look.hour, fontFamily));
    stage.pause();
  };

  const closePicture = () => {
    setPicture(null);
    stage?.resume();
  };

  const isDark = isNight(look.hour);
  const isOnDark = isDark || SANDS[look.sand].isDark;

  return (
    <main
      className={styles.root}
      data-night={isDark || undefined}
      data-on-dark={isOnDark || undefined}
      data-resting={isResting || undefined}
      data-ready={stage ? true : undefined}
    >
      <GardenCanvas
        soundRef={sound.soundRef}
        garden={garden}
        look={look}
        tool={tool}
        options={options}
        isResting={isResting}
        onStage={setStage}
        onError={() => setHasFailed(true)}
        onChange={gardenStore.change}
      />

      <header className={styles.title} inert={isResting}>
        <h1 ref={titleRef}>Zen Garden</h1>
        <p>
          {hasFailed
            ? "This browser can't show the garden. It needs WebGL 2."
            : TOOLS[tool].hint}
        </p>
        <p className={styles.mouseHint}>
          Scroll to zoom. Right-drag to look around.
        </p>
      </header>

      {stage && (
        <>
          <div className={styles.corner} inert={isResting}>
            <IconButton
              label={sound.isOn ? "Turn sound off" : "Turn sound on"}
              aria-pressed={sound.isOn}
              onClick={sound.toggle}
            >
              {sound.isOn ? <Volume2 /> : <VolumeX />}
            </IconButton>
            <IconButton label="Settings" popoverTarget="settings">
              <Settings />
            </IconButton>
            <IconButton label="Sit back" onClick={() => setIsResting(true)}>
              <Coffee />
            </IconButton>
            <IconButton label="Save picture" onClick={takePicture}>
              <Camera />
            </IconButton>
          </div>
          <SettingsPanel
            id="settings"
            look={look}
            getPortrait={(kind) => stage.getPortrait(kind)}
          />
          <div className={styles.dockArea} inert={isResting}>
            <Dock
              tool={tool}
              onTool={setTool}
              options={options}
              onOptions={(change) => setOptions({ ...options, ...change })}
              canUndo={past.length > 0}
              canRedo={future.length > 0}
              getPortrait={(kind) => stage.getPortrait(kind)}
            />
          </div>
        </>
      )}

      {isResting && (
        // Any press on the garden also gets you back up.
        <div
          role="presentation"
          className={styles.rest}
          onClick={() => setIsResting(false)}
        >
          <IconButton label="Back to gardening">
            <X />
          </IconButton>
        </div>
      )}

      {picture && (
        <ExportPreviewModal
          title="Your garden"
          description="Keep it, or send it to someone who could use some calm."
          fileName="zen-garden.png"
          imageAlt="A picture of your garden"
          imageSrc={picture}
          onClose={closePicture}
          shareHeading="Share your garden"
        />
      )}
    </main>
  );
}
