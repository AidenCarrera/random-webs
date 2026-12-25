"use client";

import localFont from "next/font/local";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { useAmbience } from "../hooks/use-ambience";
import { useIdle } from "../hooks/use-idle";
import { useSettings } from "../hooks/use-settings";
import { useTabTitle } from "../hooks/use-tab-title";
import { useTimer } from "../hooks/use-timer";
import { formatTime } from "../lib/format-time";
import { ROOMS, type Room } from "../lib/rooms";
import styles from "../styles.module.css";
import { Radio, type Track } from "./radio";
import { RoomPanel } from "./room-panel";
import { RoomView } from "./room-view";
import { SoundPanel } from "./sound-panel";
import { TimerPanel } from "./timer-panel";
import { TrackPanel } from "./track-panel";

const vt323 = localFont({
  src: "../../../../public/fonts/vt323-400-latin.woff2",
  weight: "400",
});

const HIDE_CONTROLS_MS = 6000;
const FIRST_TRACK = "Lofi Hip Hop";
const PANELS = ["Tracks", "Room", "Sounds"] as const;
type Panel = (typeof PANELS)[number];

type StudyProps = {
  tracks: Track[];
  alarms: { name: string; src: string }[];
};

/** Releases focus after a click, so the space bar plays and pauses again. */
function blurAfterClick(event: React.MouseEvent) {
  const isMouseClick = event.detail > 0;
  if (isMouseClick && event.target instanceof Element) {
    event.target.closest("button")?.blur();
  }
}

const getAllLamps = (room: Room) => [...room.lamps.keys()];

export function Study({ tracks, alarms }: StudyProps) {
  const alarmRef = useRef<HTMLAudioElement>(null);
  const purrRef = useRef<HTMLAudioElement>(null);
  const [settings, updateSettings] = useSettings();
  const [hasEntered, setHasEntered] = useState(false);
  // Not the track itself: a page refresh replaces every object in `tracks`.
  const [trackSrc, setTrackSrc] = useState(
    () => tracks.find(({ title }) => title === FIRST_TRACK)?.src,
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const [openPanel, setOpenPanel] = useState<Panel | null>(null);
  const [previewedRoom, setPreviewedRoom] = useState<Room | null>(null);
  const [litLamps, setLitLamps] = useState<number[]>([]);
  const [isPurring, setIsPurring] = useState(false);
  const isIdle = useIdle(HIDE_CONTROLS_MS);

  const track = tracks.find(({ src }) => src === trackSrc) ?? tracks[0];
  const room = ROOMS.find(({ id }) => id === settings.roomId) ?? ROOMS[0];
  const lamps = room.lamps.map((_, index) => litLamps.includes(index));
  const scene = previewedRoom
    ? {
        room: previewedRoom,
        weather: previewedRoom.weather,
        lamps: previewedRoom.lamps.map(() => true),
      }
    : { room, weather: settings.weather, lamps };

  useAmbience(hasEntered, {
    rain: settings.weather === "rain" ? settings.rain : 0,
    cafe: settings.cafe,
    vinyl: settings.vinyl,
  });

  const playAlarm = (name: string) => {
    const audio = alarmRef.current!;
    audio.pause();
    const alarm = alarms.find((option) => option.name === name);
    if (!alarm) return;
    audio.src = alarm.src;
    audio.play().catch((error: unknown) => {
      // Picking another alarm cancels this one, which is not a failure.
      if (error instanceof DOMException && error.name === "AbortError") return;
      console.error(`Failed to play ${alarm.src}:`, error);
    });
  };

  const timer = useTimer(
    { focus: settings.focusMinutes, break: settings.breakMinutes },
    () => playAlarm(settings.alarm),
  );
  useTabTitle(
    timer.isRunning
      ? `${formatTime(timer.secondsLeft)} - ${timer.mode === "focus" ? "Focus" : "Break"}`
      : null,
  );

  const skip = (step: 1 | -1) =>
    setTrackSrc(
      tracks[(tracks.indexOf(track) + step + tracks.length) % tracks.length]
        .src,
    );

  const petCat = () => {
    setIsPurring(true);
    purrRef.current!.play().catch(() => setIsPurring(false));
  };

  const showPanel = (panel: Panel | null) => {
    setOpenPanel(panel);
    setPreviewedRoom(null);
  };

  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.key === "Escape") showPanel(null);
    if (event.key !== " " || !hasEntered) return;
    if (event.target instanceof HTMLButtonElement) return;
    event.preventDefault();
    if (!event.repeat) setIsPlaying(!isPlaying);
  });

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <main
      className={`${vt323.className} ${styles.root}`}
      data-idle={(isIdle && !openPanel) || undefined}
      onClick={blurAfterClick}
    >
      <RoomView
        {...scene}
        isCatAsleep={timer.isRunning && timer.mode === "focus"}
        isCatPurring={isPurring}
        hasScanlines={settings.hasScanlines}
        onLampClick={(index) =>
          setLitLamps(
            litLamps.includes(index)
              ? litLamps.filter((other) => other !== index)
              : [...litLamps, index],
          )
        }
        onCatClick={petCat}
      />
      <audio ref={alarmRef} preload="none" />
      <audio
        ref={purrRef}
        src="/lofi-pixel-study/sounds/purr.mp3"
        preload="none"
        onEnded={() => setIsPurring(false)}
      />

      {hasEntered ? (
        <>
          <h1 className="sr-only">Lofi Pixel Study</h1>
          <TimerPanel
            timer={timer}
            minutes={settings[`${timer.mode}Minutes`]}
            onMinutesChange={(minutes) =>
              updateSettings({ [`${timer.mode}Minutes`]: minutes })
            }
          />
          <div className={styles.dock}>
            <Radio
              track={track}
              isPlaying={isPlaying}
              onPlayingChange={setIsPlaying}
              onSkip={skip}
              settings={settings}
              onSettingsChange={updateSettings}
            >
              {PANELS.map((panel) => (
                <button
                  key={panel}
                  type="button"
                  aria-expanded={openPanel === panel}
                  onClick={() => showPanel(openPanel === panel ? null : panel)}
                >
                  {panel}
                </button>
              ))}
            </Radio>
            {openPanel && (
              <section
                aria-label={openPanel}
                className={`${styles.box} ${styles.panel}`}
              >
                {openPanel === "Tracks" && (
                  <TrackPanel
                    tracks={tracks}
                    current={track}
                    onPick={(next) => {
                      setTrackSrc(next.src);
                      setIsPlaying(true);
                    }}
                  />
                )}
                {openPanel === "Room" && (
                  <RoomPanel
                    settings={settings}
                    onChange={updateSettings}
                    areLampsOn={lamps.includes(true)}
                    onLampsChange={(areOn) =>
                      setLitLamps(areOn ? getAllLamps(room) : [])
                    }
                    onPreview={setPreviewedRoom}
                    onPick={(next) => {
                      updateSettings({
                        roomId: next.id,
                        weather: next.weather,
                      });
                      setPreviewedRoom(null);
                      setLitLamps(getAllLamps(next));
                    }}
                  />
                )}
                {openPanel === "Sounds" && (
                  <SoundPanel
                    settings={settings}
                    onChange={updateSettings}
                    alarms={alarms.map(({ name }) => name)}
                    onAlarmPick={(alarm) => {
                      updateSettings({ alarm });
                      playAlarm(alarm);
                    }}
                  />
                )}
              </section>
            )}
          </div>
        </>
      ) : (
        <div className={`${styles.box} ${styles.intro}`}>
          <h1>Lofi Pixel Study</h1>
          <p>Click the lamps, pet the cat, and get some work done.</p>
          <button
            type="button"
            onClick={() => {
              setHasEntered(true);
              setIsPlaying(true);
              setLitLamps(getAllLamps(room));
              // Safari only lets the timer play sounds that a click has loaded.
              alarmRef.current!.load();
            }}
            className={styles.primary}
          >
            Enter room
          </button>
        </div>
      )}
    </main>
  );
}
