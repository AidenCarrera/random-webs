import { useEffect, useRef } from "react";

/** Scrolls a row sideways to whatever is chosen in it. */
export function useCentered<T extends HTMLElement>(chosen: string | null) {
  const listRef = useRef<T>(null);

  useEffect(() => {
    const list = listRef.current!;
    const item = list.querySelector<HTMLElement>(
      "[aria-current], [aria-pressed=true]",
    );
    if (!item) return;
    const margin = (list.clientWidth - item.offsetWidth) / 2;
    // Only this row, since scrollIntoView would move the whole page.
    list.scrollTo({ left: item.offsetLeft - margin, behavior: "smooth" });
  }, [chosen]);

  return listRef;
}
