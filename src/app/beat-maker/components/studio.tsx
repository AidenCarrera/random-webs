"use client";

import { useEffect, useState } from "react";

import { useMediaQuery } from "../hooks/use-media-query.ts";
import { StudioProvider } from "../hooks/use-studio.tsx";
import type { Beat } from "../lib/beat.ts";
import { Player } from "../lib/player.ts";
import { loadAll, remove, type StoredSound } from "../lib/store.ts";
import { StartScreen } from "./start-screen.tsx";
import { Workspace } from "./workspace.tsx";
import styles from "./studio.module.css";

/** Upright or on its side. The CSS modules use the same one. */
const PHONE =
  "(max-width: 47.99rem), (max-height: 30rem) and (orientation: landscape)";

type Session = {
  beat: Beat;
  player: Player;
  wasEdited: boolean;
  shouldPlay: boolean;
};

/** Beats that were only looked at don't pile up. */
async function removeUntouched(except: string) {
  for (const { id, isEdited } of await loadAll("beats")) {
    if (!isEdited && id !== except) await remove("beats", id);
  }
}

/** Brings back the last beat, or asks what to make first. */
export function Studio() {
  const isPhone = useMediaQuery(PHONE);
  const isWide = useMediaQuery("(min-width: 80rem)");
  const [isReady, setIsReady] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [isChoosing, setIsChoosing] = useState(true);
  const [yours, setYours] = useState<StoredSound[]>([]);
  const player = session?.player;

  useEffect(() => {
    let isCurrent = true;
    const restore = async () => {
      // Private windows can refuse storage. Everything else still works.
      const [beats, sounds] = await Promise.all([
        loadAll("beats"),
        loadAll("sounds"),
      ]).catch(() => [[], []]);
      if (!isCurrent) return;
      setYours(sounds.toSorted((a, b) => b.addedAt - a.addedAt));
      const last = beats.toSorted((a, b) => b.savedAt - a.savedAt)[0];
      if (last) {
        setSession({
          beat: last.beat,
          player: new Player(last.beat, sounds),
          wasEdited: last.isEdited,
          shouldPlay: false,
        });
        setIsChoosing(false);
      }
      setIsReady(true);
    };
    void restore();
    return () => {
      isCurrent = false;
    };
  }, []);

  useEffect(() => () => player?.close(), [player]);

  const open = (
    beat: Beat,
    options: Pick<Session, "wasEdited" | "shouldPlay">,
  ) => {
    const next = player ?? new Player(beat, yours);
    next.stop();
    next.wake();
    next.setBeat(beat);
    setSession({ beat, player: next, ...options });
    setIsChoosing(false);
    removeUntouched(beat.id).catch(() => {});
  };

  return (
    <div className={styles.root}>
      {session && (
        <StudioProvider
          key={session.beat.id}
          initialBeat={session.beat}
          player={session.player}
          wasEdited={session.wasEdited}
          shouldPlay={session.shouldPlay}
          yours={yours}
          setYours={setYours}
          isBrowserOpen={isWide}
        >
          <Workspace
            isPhone={isPhone}
            onOpenBeats={() => setIsChoosing(true)}
          />
        </StudioProvider>
      )}
      {isReady && isChoosing && (
        <StartScreen
          current={session?.beat}
          onPick={open}
          onClose={session ? () => setIsChoosing(false) : undefined}
        />
      )}
    </div>
  );
}
