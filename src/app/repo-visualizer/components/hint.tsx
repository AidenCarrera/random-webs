import { X } from "lucide-react";
import { useState } from "react";

const STORAGE_KEY = "repo-visualizer-hint";

export function Hint() {
  // Only ever rendered in the browser.
  const [isOpen, setIsOpen] = useState(
    () => localStorage.getItem(STORAGE_KEY) === null,
  );
  if (!isOpen) return null;

  return (
    <div className="flex items-center gap-3 text-xs text-(--muted) sm:text-sm [@media(max-height:30rem)]:hidden">
      <p>Drag to move it, zoom in for names, and pick a face to ride along.</p>
      <button
        type="button"
        aria-label="Close hint"
        onClick={() => {
          localStorage.setItem(STORAGE_KEY, "closed");
          setIsOpen(false);
        }}
        className="grid size-8 shrink-0 place-items-center rounded-full transition-colors hover:text-white"
      >
        <X aria-hidden="true" className="size-4" />
      </button>
    </div>
  );
}
