"use client";

import { X } from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { ExportPreviewModal } from "@/components/ExportPreviewModal";
import { isTypingTarget } from "@/lib/keyboard";

import { Notebook } from "./components/notebook";
import { Shelf } from "./components/shelf";
import { TopBar, type Menu } from "./components/top-bar";
import { WorldCanvas, type Sandbox } from "./components/world-canvas";
import { useNotebook, writeDown } from "./hooks/use-notebook";
import { DISCOVERIES, type DiscoveryId } from "./lib/discoveries";
import { Material } from "./lib/materials";
import { CHECKPOINT_KEY, load, save } from "./lib/saves";
import { drawScene, SCENES } from "./lib/scenes";
import { SHELF_ITEMS, type Tool } from "./lib/shelf";
import styles from "./styles.module.css";

const NOTICE_MS = 3200;

/** Releases focus after a click, so the shortcuts keep working. */
function blurAfterClick(event: React.MouseEvent) {
  const isMouseClick = event.detail > 0;
  if (isMouseClick && event.target instanceof Element) {
    event.target.closest<HTMLElement>("button, input")?.blur();
  }
}

export default function FallingSand() {
  const sandboxRef = useRef<Sandbox>(null);
  const found = useNotebook();
  const [tool, setTool] = useState<Tool>(Material.SAND);
  const [brush, setBrush] = useState(5);
  const [isTap, setIsTap] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [menu, setMenu] = useState<Menu>(null);
  const [isHintOpen, setIsHintOpen] = useState(true);
  const [notice, setNotice] = useState<{ text: string } | null>(null);
  const [snapshot, setSnapshot] = useState<string | null>(null);

  useEffect(() => {
    if (!notice) return;
    const timeout = setTimeout(() => setNotice(null), NOTICE_MS);
    return () => clearTimeout(timeout);
  }, [notice]);

  const discover = (id: DiscoveryId) => {
    if (writeDown(id)) {
      setNotice({ text: `Discovered: ${DISCOVERIES[id].title}!` });
    }
  };

  const saveWorld = () => {
    const isSaved = save(CHECKPOINT_KEY, sandboxRef.current!.world.getWhole());
    setNotice({
      text: isSaved ? "Saved." : "This browser has no room to save.",
    });
  };

  const loadWorld = () => {
    const saved = load(CHECKPOINT_KEY);
    if (!saved) {
      setNotice({ text: "Nothing is saved yet." });
      return;
    }
    sandboxRef.current!.world.open(saved);
  };

  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
    if (snapshot || isTypingTarget(event.target)) return;
    if (event.key === "Escape") setMenu(null);
    if (event.key === " " && !(event.target instanceof HTMLButtonElement)) {
      event.preventDefault();
      setIsPaused(!isPaused);
    }
    const key = event.key.toUpperCase();
    if (key === "P") setIsTap(!isTap);
    const item = SHELF_ITEMS.find(({ shortcut }) => shortcut === key);
    if (item) setTool(item.tool);
  });

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <>
      <main className={styles.root} onClick={blurAfterClick}>
        <div className={styles.stage}>
          <WorldCanvas
            sandboxRef={sandboxRef}
            tool={tool}
            brush={brush}
            onBrushChange={setBrush}
            isTap={isTap}
            isPaused={isPaused}
            speed={speed}
            onDiscover={discover}
          />

          <TopBar
            isPaused={isPaused}
            onPausedChange={setIsPaused}
            speed={speed}
            onSpeedChange={setSpeed}
            menu={menu}
            onMenuChange={setMenu}
            foundCount={found.length}
            onFlip={() => sandboxRef.current?.world.flip()}
            onSave={saveWorld}
            onLoad={loadWorld}
            onClear={() => sandboxRef.current?.world.clear()}
            onDownload={() =>
              setSnapshot(sandboxRef.current!.painter.capture())
            }
          />

          {menu === "scenes" && (
            <section aria-label="Scenes" className={styles.menu}>
              <h2>Start from</h2>
              <div className={styles.scenes}>
                {SCENES.map((scene) => (
                  <button
                    key={scene.name}
                    type="button"
                    onClick={() => {
                      drawScene(sandboxRef.current!.world, scene);
                      setMenu(null);
                    }}
                  >
                    {scene.name}
                  </button>
                ))}
              </div>
            </section>
          )}
          {menu === "notebook" && (
            <section aria-label="Notebook" className={styles.menu}>
              <h2>Reactions</h2>
              <Notebook found={found} />
            </section>
          )}

          <p role="status" className={styles.notice}>
            {notice?.text}
          </p>

          {isHintOpen && (
            <div className={styles.hint}>
              <p className="pointer-coarse:hidden">
                Hold to pour. Scroll to size the brush. Right-click to erase.
              </p>
              <p className="hidden pointer-coarse:block">
                Hold to pour, with as many fingers as you like.
              </p>
              <button
                type="button"
                aria-label="Close hint"
                onClick={() => setIsHintOpen(false)}
              >
                <X aria-hidden="true" />
              </button>
            </div>
          )}
        </div>

        <Shelf
          tool={tool}
          onToolChange={setTool}
          brush={brush}
          onBrushChange={setBrush}
          isTap={isTap}
          onTapChange={setIsTap}
        />
      </main>

      {/* Outside, or the home link would show through it. */}
      {snapshot && (
        <ExportPreviewModal
          title="Your Pocket World"
          description="Download your world as an image or share it directly."
          fileName="falling-sand.png"
          imageSrc={snapshot}
          onClose={() => setSnapshot(null)}
        />
      )}
    </>
  );
}
