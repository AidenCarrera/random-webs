import { Camera, Clapperboard } from "lucide-react";

import { canFilm, FILM_SECONDS } from "../lib/film";
import { FRAMES, type FrameName } from "../lib/frame";
import { SHEET } from "./sheet";

const ICON_SCALE = 1 / 34;
const FRAME_NAMES = Object.keys(FRAMES) as FrameName[];

type FramePickerProps = {
  panelId: string;
  title: string;
  icon: React.ReactNode;
  onPick: (frame: FrameName) => void;
};

function FramePicker({ panelId, title, icon, onPick }: FramePickerProps) {
  return (
    <section>
      <h2 className="flex items-center gap-2 text-sm font-semibold [&_svg]:size-4">
        {icon}
        {title}
      </h2>
      <div className="mt-3 flex gap-2">
        {FRAME_NAMES.map((name) => (
          <button
            key={name}
            type="button"
            aria-label={`${title}, ${name}`}
            popoverTarget={panelId}
            popoverTargetAction="hide"
            onClick={() => onPick(name)}
            className="group flex h-22 flex-1 flex-col items-center justify-end gap-2 rounded-xl bg-white/5 pb-2 text-xs text-(--muted) capitalize transition-colors hover:bg-white/10 hover:text-white"
          >
            <span className="grid flex-1 place-items-center pt-2">
              <span
                className="rounded-xs border border-current bg-radial from-[#8fb2ff]/50 to-transparent"
                style={{
                  width: FRAMES[name].width * ICON_SCALE,
                  height: FRAMES[name].height * ICON_SCALE,
                }}
              />
            </span>
            {name}
          </button>
        ))}
      </div>
    </section>
  );
}

type SharePanelProps = {
  id: string;
  onPhoto: (frame: FrameName) => void;
  onFilm: (frame: FrameName) => void;
};

export function SharePanel({ id, onPhoto, onFilm }: SharePanelProps) {
  return (
    <div
      id={id}
      popover="auto"
      className={`${SHEET} space-y-6 sm:inset-x-auto sm:top-18 sm:right-6 sm:bottom-auto sm:w-80 sm:starting:open:-translate-y-3`}
    >
      <FramePicker
        panelId={id}
        title="Picture"
        icon={<Camera aria-hidden="true" />}
        onPick={onPhoto}
      />
      {canFilm() && (
        <div>
          <FramePicker
            panelId={id}
            title="Film"
            icon={<Clapperboard aria-hidden="true" />}
            onPick={onFilm}
          />
          <p className="mt-3 text-xs leading-relaxed text-(--muted)">
            Plays the whole history in about {FILM_SECONDS} seconds while
            recording it. Keep this tab open.
          </p>
        </div>
      )}
    </div>
  );
}
