import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { useDrop } from "../hooks/use-drop.ts";
import { useLevels } from "../hooks/use-levels.ts";
import { useShortcuts } from "../hooks/use-shortcuts.ts";
import { useStudio } from "../hooks/use-studio.tsx";
import { Bench, PhoneBench } from "./bench.tsx";
import { Browser } from "./browser.tsx";
import { ExportDialog } from "./export-dialog.tsx";
import { Rack } from "./rack.tsx";
import { Transport } from "./transport.tsx";
import styles from "./studio.module.css";

const NOTICE_MS = 5000;

type WorkspaceProps = { isPhone: boolean; onOpenBeats: () => void };

/** Releases focus after a click, so the space bar plays and stops again. */
function blurAfterClick(event: React.MouseEvent) {
  const isMouseClick = event.detail > 0;
  const { activeElement } = document;
  // The target can be a parent that captured the pointer during a drag.
  if (isMouseClick && activeElement instanceof HTMLButtonElement) {
    activeElement.blur();
  }
}

/** The studio around one beat. */
export function Workspace({ isPhone, onOpenBeats }: WorkspaceProps) {
  const { browsing, notice, player, setBrowsing, setNotice } = useStudio();
  const [isExporting, setIsExporting] = useState(false);
  const rootRef = useRef<HTMLElement>(null);
  const { place, handlers } = useDrop();
  useShortcuts();
  useLevels(rootRef, player);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice, setNotice]);

  // A finger only gets to turn on sound once it lifts.
  useEffect(() => {
    window.addEventListener("pointerup", player.wake);
    // Calls and locked screens pause the sound of a phone.
    document.addEventListener("visibilitychange", player.wake);
    window.addEventListener("keydown", player.wake);
    return () => {
      window.removeEventListener("pointerup", player.wake);
      document.removeEventListener("visibilitychange", player.wake);
      window.removeEventListener("keydown", player.wake);
    };
  }, [player]);

  return (
    <main
      {...handlers}
      ref={rootRef}
      className={styles.studio}
      data-browsing={browsing ?? undefined}
      onClick={blurAfterClick}
    >
      <h1 className="sr-only">Beat Maker</h1>
      <Transport
        isBrowserOpen={browsing !== null}
        onBrowse={() => setBrowsing(browsing ? null : "add")}
        onOpenBeats={onOpenBeats}
        onExport={() => setIsExporting(true)}
      />
      {browsing && <Browser onClose={() => setBrowsing(null)} />}
      <Rack dropPlace={place} />
      {isPhone ? <PhoneBench /> : <Bench />}
      {notice && (
        <div role="status" className={styles.notice}>
          {notice}
          <button
            type="button"
            aria-label="Dismiss"
            onClick={() => setNotice("")}
          >
            <X aria-hidden="true" />
          </button>
        </div>
      )}
      {isExporting && <ExportDialog onClose={() => setIsExporting(false)} />}
    </main>
  );
}
