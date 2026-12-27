import { useState } from "react";

import { SOUND_TYPE, type Sound } from "../lib/sounds.ts";
import { useLibrary } from "./use-library.ts";
import { useStudio } from "./use-studio.tsx";

/** The track under the pointer, or "new" anywhere else among the tracks. */
function findPlace(event: React.DragEvent) {
  const target = event.target as Element;
  const row = target.closest<HTMLElement>("[data-row]");
  if (row) return row.dataset.row!;
  return target.closest("[data-rack]") ? "new" : null;
}

const canTake = ({ dataTransfer }: React.DragEvent) =>
  dataTransfer.types.includes("Files") ||
  dataTransfer.types.includes(SOUND_TYPE);

/** Takes sounds from the browser, and files from anywhere on the computer. */
export function useDrop() {
  const { beat } = useStudio();
  const { sounds, swap, add, upload } = useLibrary();
  const [place, setPlace] = useState<string | null>(null);

  return {
    place,
    handlers: {
      onDragOver(event: React.DragEvent) {
        if (!canTake(event)) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
        setPlace(findPlace(event));
      },
      onDragLeave(event: React.DragEvent) {
        if (event.currentTarget === event.target) setPlace(null);
      },
      onDragEnd: () => setPlace(null),
      async onDrop(event: React.DragEvent) {
        if (!canTake(event)) return;
        event.preventDefault();
        setPlace(null);
        const target = findPlace(event);
        const id = event.dataTransfer.getData(SOUND_TYPE);
        const picked: Sound[] = id
          ? sounds.filter((sound) => sound.id === id)
          : await upload([...event.dataTransfer.files]);
        const track = beat.tracks.find((other) => other.id === target);
        const [first, ...others] = picked;
        if (!first || target === null) return;
        if (track) swap(track, first);
        else add(first);
        others.forEach(add);
      },
    },
  };
}
