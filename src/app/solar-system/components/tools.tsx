import {
  Camera,
  Clapperboard,
  Eye,
  Volume2,
  VolumeX,
  type LucideIcon,
} from "lucide-react";

import type { Settings } from "../hooks/use-settings";
import { Switch } from "./panel";

/** Lucide has no comets. */
function CometIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    >
      <circle cx="7" cy="17" r="4" fill="currentColor" stroke="none" />
      <path d="M9 10.5 16 3M13.5 15 21 8M12.5 11.5 21 3" />
    </svg>
  );
}

type ToolProps = {
  label: string;
  icon: LucideIcon | (() => React.ReactNode);
  onClick: () => void;
  isPressed?: boolean;
  isExpanded?: boolean;
};

function Tool({
  label,
  icon: Icon,
  onClick,
  isPressed,
  isExpanded,
}: ToolProps) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={isPressed}
      aria-expanded={isExpanded}
      onClick={onClick}
      className="grid size-11 place-items-center rounded-full text-white/85 transition-colors aria-expanded:bg-white/16 aria-pressed:bg-white aria-pressed:text-black pointer-fine:not-aria-pressed:hover:bg-white/16 [&_svg]:size-5.5"
    >
      <Icon />
    </button>
  );
}

type ToolsProps = {
  settings: Settings;
  onSettings: (change: Partial<Settings>) => void;
  isViewOpen: boolean;
  onView: () => void;
  isThrowing: boolean;
  onComet: () => void;
  onTour: () => void;
  onPicture: () => void;
};

export function Tools({
  settings,
  onSettings,
  isViewOpen,
  onView,
  isThrowing,
  onComet,
  onTour,
  onPicture,
}: ToolsProps) {
  const { hasSound } = settings;
  return (
    <div className="flex flex-col items-end gap-1 md:flex-col-reverse">
      <div className="flex flex-col gap-1 md:flex-row">
        <Tool
          label="Throw comets"
          icon={CometIcon}
          isPressed={isThrowing}
          onClick={onComet}
        />
        <Tool label="Take a tour" icon={Clapperboard} onClick={onTour} />
        <Tool
          label={hasSound ? "Mute" : "Unmute"}
          icon={hasSound ? Volume2 : VolumeX}
          onClick={() => onSettings({ hasSound: !hasSound })}
        />
        <Tool label="Save picture" icon={Camera} onClick={onPicture} />
        <Tool
          label="View"
          icon={Eye}
          isExpanded={isViewOpen}
          onClick={onView}
        />
      </div>
      {isViewOpen && <ViewMenu settings={settings} onSettings={onSettings} />}
    </div>
  );
}

function ViewMenu({
  settings,
  onSettings,
}: Pick<ToolsProps, "settings" | "onSettings">) {
  const { showOrbits, showNames, showZone } = settings;
  return (
    <section
      aria-label="View"
      className="w-64 animate-in rounded-3xl bg-[#0c0c12] px-4 py-3 fade-in"
    >
      <Switch
        label="Orbits"
        isOn={showOrbits}
        onChange={(next) => onSettings({ showOrbits: next })}
      />
      <Switch
        label="Names"
        isOn={showNames}
        onChange={(next) => onSettings({ showNames: next })}
      />
      <Switch
        label="Habitable zone"
        isOn={showZone}
        onChange={(next) => onSettings({ showZone: next })}
      />
      <p className="mt-2 border-t border-white/12 pt-3 text-[0.8125rem] leading-relaxed text-white/60 [&_a]:underline [&_a]:underline-offset-2 hover:[&_a]:text-white">
        Planet maps by{" "}
        <a
          href="https://www.solarsystemscope.com/textures/"
          target="_blank"
          rel="noreferrer"
        >
          Solar System Scope
        </a>
        , resized under{" "}
        <a
          href="https://creativecommons.org/licenses/by/4.0/"
          target="_blank"
          rel="noreferrer"
        >
          CC BY 4.0
        </a>
        . Milky Way by{" "}
        <a
          href="https://svs.gsfc.nasa.gov/4851"
          target="_blank"
          rel="noreferrer"
        >
          NASA/Goddard and Gaia DPAC
        </a>
        . Stars from the Yale Bright Star Catalogue.
      </p>
    </section>
  );
}
