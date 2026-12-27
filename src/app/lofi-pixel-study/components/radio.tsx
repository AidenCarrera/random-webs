import { useEffect, useEffectEvent, useRef, useState } from "react";

import { formatTime } from "../lib/format-time";
import type { Settings } from "../lib/settings";
import styles from "../styles.module.css";
import { PixelIcon } from "./pixel-icon";
import { PixelSlider } from "./pixel-slider";

export type Track = { title: string; artist: string; src: string };

type RadioProps = {
  track: Track;
  isPlaying: boolean;
  onPlayingChange: (isPlaying: boolean) => void;
  onSkip: (step: 1 | -1) => void;
  settings: Pick<Settings, "volume" | "isMuted" | "isRepeating">;
  onSettingsChange: (change: Partial<Settings>) => void;
  /** Buttons for the panels above the radio. */
  children: React.ReactNode;
};

export function Radio({
  track,
  isPlaying,
  onPlayingChange,
  onSkip,
  settings: { volume, isMuted, isRepeating },
  onSettingsChange,
  children,
}: RadioProps) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const isSilent = isMuted || volume === 0;

  const stop = useEffectEvent(() => onPlayingChange(false));

  useEffect(() => {
    const audio = audioRef.current!;
    if (!isPlaying) {
      audio.pause();
      return;
    }
    audio.play().catch((error: unknown) => {
      // Skipping or pausing before playback begins is not a failure.
      if (error instanceof DOMException && error.name === "AbortError") return;
      console.error(`Failed to play ${track.src}:`, error);
      stop();
    });
  }, [isPlaying, track.src]);

  useEffect(() => {
    audioRef.current!.volume = volume;
  }, [volume]);

  // Lets media keys and phone lock screens control the radio.
  const handleMediaKey = useEffectEvent(
    ({ action }: MediaSessionActionDetails) => {
      if (action === "nexttrack") onSkip(1);
      else if (action === "previoustrack") onSkip(-1);
      else onPlayingChange(action === "play");
    },
  );

  useEffect(() => {
    if (!("mediaSession" in navigator)) return;
    const { mediaSession } = navigator;
    const actions = ["play", "pause", "nexttrack", "previoustrack"] as const;
    actions.forEach((name) =>
      mediaSession.setActionHandler(name, (details) => handleMediaKey(details)),
    );
    return () =>
      actions.forEach((name) => mediaSession.setActionHandler(name, null));
  }, []);

  useEffect(() => {
    if (!("mediaSession" in navigator)) return;
    navigator.mediaSession.metadata = new MediaMetadata(track);
  }, [track]);

  return (
    <section aria-label="Radio" className={`${styles.box} ${styles.radio}`}>
      <audio
        ref={audioRef}
        src={track.src}
        loop={isRepeating}
        muted={isMuted}
        preload="metadata"
        onTimeUpdate={(event) => setTime(event.currentTarget.currentTime)}
        onDurationChange={(event) =>
          setDuration(event.currentTarget.duration || 0)
        }
        // Calls and other apps can pause it too, not just the button.
        onPlay={() => onPlayingChange(true)}
        onPause={(event) => onPlayingChange(event.currentTarget.ended)}
        onEnded={() => onSkip(1)}
      />

      <p className={styles.track}>
        <span>{track.title}</span>
        <span>{track.artist}</span>
      </p>

      <div className={styles.transport}>
        <button
          type="button"
          aria-label="Repeat track"
          aria-pressed={isRepeating}
          onClick={() => onSettingsChange({ isRepeating: !isRepeating })}
        >
          <PixelIcon name="repeat" />
        </button>
        <button
          type="button"
          aria-label="Previous track"
          onClick={() => onSkip(-1)}
        >
          <PixelIcon name="previous" />
        </button>
        <button
          type="button"
          aria-label={isPlaying ? "Pause" : "Play"}
          onClick={() => onPlayingChange(!isPlaying)}
          className={styles.primary}
        >
          <PixelIcon name={isPlaying ? "pause" : "play"} />
        </button>
        <button type="button" aria-label="Next track" onClick={() => onSkip(1)}>
          <PixelIcon name="next" />
        </button>
      </div>

      <div className={styles.volume}>
        <button
          type="button"
          aria-label={isSilent ? "Unmute" : "Mute"}
          onClick={() =>
            onSettingsChange({
              isMuted: !isSilent,
              volume: volume || 0.5,
            })
          }
        >
          <PixelIcon name={isSilent ? "muted" : "volume"} />
        </button>
        <PixelSlider
          label="Volume"
          value={isMuted ? 0 : volume}
          onChange={(next) =>
            onSettingsChange({ volume: next, isMuted: false })
          }
        />
      </div>

      <div className={styles.progress}>
        <span>{formatTime(time)}</span>
        <PixelSlider
          label="Track position"
          value={time}
          max={duration}
          step={1}
          valueText={`${formatTime(time)} of ${formatTime(duration)}`}
          onChange={(next) => {
            audioRef.current!.currentTime = next;
            setTime(next);
          }}
        />
        <span>{formatTime(duration)}</span>
      </div>

      <div className={styles.panelButtons}>{children}</div>
    </section>
  );
}
