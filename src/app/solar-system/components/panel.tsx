import { useEffect, useRef } from "react";

export const PANEL_BUTTON =
  "h-11 shrink-0 rounded-full px-5 text-[0.9375rem] font-medium transition-colors";

/** A sheet at the bottom of a phone, or a card on the right of the screen. */
export function Panel({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  const panelRef = useRef<HTMLElement>(null);

  // The button that opened it is gone, and keyboards need a place to go on.
  useEffect(() => panelRef.current!.focus(), []);

  return (
    <section
      ref={panelRef}
      tabIndex={-1}
      aria-label={label}
      className="absolute inset-x-0 bottom-0 h-[21.5rem] outline-none animate-in overflow-y-auto rounded-t-3xl bg-[#0c0c12] px-4 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] fade-in md:inset-x-auto md:top-1/2 md:right-5 md:bottom-auto md:h-auto md:max-h-[calc(100%-5rem)] md:w-84 md:-translate-y-1/2 md:rounded-3xl md:p-5"
    >
      {children}
    </section>
  );
}

type SwitchProps = {
  label: string;
  isOn: boolean;
  onChange: (isOn: boolean) => void;
};

/** A moon that slides from one side to the other. */
export function Switch({ label, isOn, onChange }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={isOn}
      onClick={() => onChange(!isOn)}
      className="group flex h-11 items-center gap-2.5 text-sm"
    >
      <span className="h-6 w-10 rounded-full bg-white/20 p-1 transition-colors group-aria-checked:bg-(--star)">
        <span className="block size-4 rounded-full bg-white transition-transform group-aria-checked:translate-x-4 group-aria-checked:bg-black" />
      </span>
      {label}
    </button>
  );
}
