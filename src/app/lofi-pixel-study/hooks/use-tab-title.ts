import { useEffect } from "react";

/** Replaces the page's title for as long as there is another one to show. */
export function useTabTitle(title: string | null) {
  useEffect(() => {
    if (!title) return;
    const pageTitle = document.title;
    document.title = title;
    return () => {
      document.title = pageTitle;
    };
  }, [title]);
}
