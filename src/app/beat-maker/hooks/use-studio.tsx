import { createContext, use, useEffect, useEffectEvent, useState } from "react";

import type { Target } from "../engine/sequencer.ts";
import { getClipPattern, STEPS_PER_BAR } from "../engine/timing.ts";
import type { Beat, Scene, Track } from "../lib/beat.ts";
import { getPattern, toggleSwap } from "../lib/edits.ts";
import type { Player } from "../lib/player.ts";
import { getSound, type Sound } from "../lib/sounds.ts";
import type { StoredSound } from "../lib/store.ts";
import { useAutosave } from "./use-autosave.ts";
import { useHistory } from "./use-history.ts";
import { useReport } from "./use-report.ts";

export const VIEWS = ["Steps", "Jam", "Song"] as const;
export type View = (typeof VIEWS)[number];

/** What picking a sound does: swap the selected track's, or add a track. */
type Browsing = "swap" | "add" | null;

const MISSING_SOUND: Sound = { id: "", name: "Missing", category: "perc" };

type StudioOptions = {
  initialBeat: Beat;
  /** False for a starting point nobody has changed yet. */
  wasEdited: boolean;
  shouldPlay: boolean;
  player: Player;
  yours: StoredSound[];
  setYours: React.Dispatch<React.SetStateAction<StoredSound[]>>;
  isBrowserOpen: boolean;
};

function useStudioState({
  initialBeat,
  wasEdited,
  shouldPlay,
  player,
  yours,
  setYours,
  isBrowserOpen,
}: StudioOptions) {
  const { value: beat, ...history } = useHistory(initialBeat);
  const [view, setView] = useState<View>("Steps");
  const [trackId, setTrackId] = useState(beat.tracks[0]?.id);
  const [patternId, setPatternId] = useState(beat.patterns[0].id);
  const [sectionId, setSectionId] = useState(beat.song[0]?.id);
  /** Clips of other patterns that got mixed in while jamming. */
  const [swaps, setSwaps] = useState<Scene["swaps"]>({});
  const [isPlaying, setIsPlaying] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [notice, setNotice] = useState("");
  const [browsing, setBrowsing] = useState<Browsing>(
    isBrowserOpen ? "add" : null,
  );

  const [live, setLive] = useState<{ now?: Target; next?: Target }>({});
  const launches = useReport(player, (report) => report.launches);
  const [seenLaunches, setSeenLaunches] = useState(launches);
  if (launches !== seenLaunches) {
    setSeenLaunches(launches);
    if (live.next) setLive({ now: live.next });
  }

  useEffect(() => player.setBeat(beat), [player, beat]);
  useAutosave(beat, wasEdited || history.canUndo || history.canRedo, () =>
    setNotice("This browser can't save your beat. Export it before you leave."),
  );

  const track = beat.tracks.find(({ id }) => id === trackId) ?? beat.tracks[0];
  const section = beat.song.find(({ id }) => id === sectionId) ?? beat.song[0];
  /** The pattern that the notes on screen belong to. */
  const pattern = getPattern(
    beat,
    view === "Song" && section
      ? (getClipPattern(section, track?.id ?? "") ?? section.pattern)
      : patternId,
  );

  const getTarget = (next: View): Target =>
    next === "Song" && section
      ? { section: beat.song.indexOf(section) }
      : {
          scene: {
            pattern: pattern.id,
            swaps: next === "Jam" ? swaps : {},
          },
        };

  /** Changes to something else on the next bar line, if anything plays. */
  const launch = (target: Target) => {
    if (!isPlaying) return;
    player.launch(target);
    setLive({ ...live, next: target });
  };

  const play = () => {
    const target = getTarget(view);
    player.play(target);
    setLive({ next: target });
    setIsPlaying(true);
  };

  const stop = () => {
    player.stop();
    setLive({});
    setIsPlaying(false);
    setIsRecording(false);
  };

  const playFirst = useEffectEvent(play);
  useEffect(() => {
    if (!shouldPlay) return;
    let isCurrent = true;
    void player.loadAll().then(() => {
      if (isCurrent) playFirst();
    });
    return () => {
      isCurrent = false;
    };
  }, [player, shouldPlay]);

  return {
    beat,
    ...history,
    player,
    yours,
    setYours,
    notice,
    setNotice,
    browsing,
    setBrowsing,
    view,
    track,
    pattern,
    section,
    swaps,
    live,
    isPlaying,
    isRecording,
    togglePlaying: isPlaying ? stop : play,

    toggleRecording() {
      setIsRecording(!isRecording);
      if (!isPlaying) play();
    },

    /** Where the music is right now: steps into the pattern, and the song. */
    getPlace() {
      if (!isPlaying) return { step: 0, songStep: 0 };
      const { origin, section: index } = player.report;
      const step = Math.max(0, player.getStep() - origin);
      const barsBefore = beat.song
        .slice(0, index ?? 0)
        .reduce((sum, { bars }) => sum + bars, 0);
      return {
        step: step % (pattern.bars * STEPS_PER_BAR),
        songStep: barsBefore * STEPS_PER_BAR + step,
      };
    },

    selectTrack: setTrackId,

    getSoundOf: ({ sound }: Track): Sound =>
      getSound(sound) ?? yours.find(({ id }) => id === sound) ?? MISSING_SOUND,

    /** What you look at is what you hear. */
    changeView(next: View) {
      if (next === view) return;
      setView(next);
      setPatternId(pattern.id);
      launch(getTarget(next));
    },

    selectPattern(id: string) {
      setPatternId(id);
      setSwaps({});
      launch({ scene: { pattern: id, swaps: {} } });
    },

    /** Plays one track's clip from any pattern, or takes it out again. */
    toggleClip(id: string, from: string) {
      const scene = { pattern: patternId, swaps };
      const next =
        getClipPattern(scene, id) === from
          ? toggleSwap(scene, id).swaps
          : { ...swaps, [id]: from };
      setSwaps(next);
      launch({ scene: { pattern: patternId, swaps: next } });
    },

    selectSection(id: string) {
      setSectionId(id);
      launch({ section: beat.song.findIndex((other) => other.id === id) });
    },
  };
}

type StudioState = ReturnType<typeof useStudioState>;

const StudioContext = createContext<StudioState | null>(null);

export function StudioProvider({
  children,
  ...options
}: StudioOptions & { children: React.ReactNode }) {
  return (
    <StudioContext value={useStudioState(options)}>{children}</StudioContext>
  );
}

export function useStudio() {
  const studio = use(StudioContext);
  if (!studio) throw new Error("useStudio needs a StudioProvider around it.");
  return studio;
}
