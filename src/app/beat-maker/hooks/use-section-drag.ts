import { useRef } from "react";

import { changeSection, moveSection } from "../lib/edits.ts";
import { useStudio } from "./use-studio.tsx";

const DRAG_PIXELS = 6;
const MAX_SECTION_BARS = 16;

/** Drag a section to move it, or its right end to make it longer. */
export function useSectionDrag() {
  const { beat, edit, selectSection } = useStudio();
  const drag = useRef<{
    id: string;
    x: number;
    bars: number;
    barWidth: number;
    isResizing: boolean;
    hasMoved: boolean;
  }>(null);

  return {
    onPointerDown(event: React.PointerEvent<HTMLElement>) {
      const head = (event.target as Element).closest<HTMLElement>(
        "[data-section]",
      );
      if (!head || event.button !== 0) return;
      const id = head.dataset.section!;
      const { bars } = beat.song.find((section) => section.id === id)!;
      head.setPointerCapture(event.pointerId);
      drag.current = {
        id,
        bars,
        x: event.clientX,
        barWidth: head.offsetWidth / bars,
        isResizing: (event.target as HTMLElement).dataset.edge !== undefined,
        hasMoved: false,
      };
    },

    onPointerMove(event: React.PointerEvent) {
      const current = drag.current;
      if (!current) return;
      const { id, x, bars, barWidth, isResizing } = current;
      const distance = event.clientX - x;
      if (Math.abs(distance) > DRAG_PIXELS) current.hasMoved = true;
      if (!current.hasMoved) return;
      const section = beat.song.find((other) => other.id === id)!;
      if (isResizing) {
        const wanted = bars + Math.round(distance / barWidth);
        const next = Math.min(MAX_SECTION_BARS, Math.max(1, wanted));
        if (next !== section.bars) {
          edit((old) => changeSection(old, id, { bars: next }), `bars ${id}`);
        }
        return;
      }
      const over = document
        .elementsFromPoint(event.clientX, event.clientY)
        .map((element) => element.closest<HTMLElement>("[data-section]"))
        .find((head) => head && head.dataset.section !== id);
      if (!over) return;
      // Past its middle, or two sections of different sizes would flicker.
      const { left, width } = over.getBoundingClientRect();
      const from = beat.song.indexOf(section);
      const to = beat.song.findIndex(
        (other) => other.id === over.dataset.section,
      );
      const isPast =
        to > from
          ? event.clientX > left + width / 2
          : event.clientX < left + width / 2;
      if (isPast) edit((old) => moveSection(old, id, to), `move ${id}`);
    },

    onPointerUp() {
      const current = drag.current;
      if (current && !current.hasMoved) selectSection(current.id);
      drag.current = null;
    },

    onPointerCancel() {
      drag.current = null;
    },

    onClick(event: React.MouseEvent) {
      const head = (event.target as Element).closest<HTMLElement>(
        "[data-section]",
      );
      if (head && event.detail === 0) selectSection(head.dataset.section!);
    },
  };
}
