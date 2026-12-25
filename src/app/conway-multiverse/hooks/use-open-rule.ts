import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import { parseRule, ruleString, type Rule } from "../lib/rules";

const SAVE_DELAY_MS = 300;

function subscribe(onChange: () => void) {
  window.addEventListener("popstate", onChange);
  return () => window.removeEventListener("popstate", onChange);
}

/** Some apps encode the slash when they share a link. */
const readAddress = () =>
  parseRule(window.location.hash.slice(1).replace(/%2F/i, "/"));

function writeAddress(rule: Rule | null, how: "pushState" | "replaceState") {
  const map = window.location.pathname;
  const url = rule === null ? map : `#${ruleString(rule)}`;
  window.history[how](null, "", url);
}

/** The universe that is open, which the address remembers as #B3/S23. */
export function useOpenRule() {
  const saved = useSyncExternalStore(subscribe, readAddress, () => null);
  /** Newer than what is saved, until the visitor goes back or forward. */
  const [draft, setDraft] = useState<{ rule: Rule | null } | null>(null);
  /** Whether the map is one step back in the history. */
  const isMapBehindRef = useRef(false);
  const rule = draft ? draft.rule : saved;

  useEffect(
    () =>
      subscribe(() => {
        isMapBehindRef.current = false;
        setDraft(null);
      }),
    [],
  );

  // Browsers block pages that change their address too often.
  useEffect(() => {
    if (!draft || draft.rule === null) return;
    const timeout = setTimeout(
      () => writeAddress(draft.rule, "replaceState"),
      SAVE_DELAY_MS,
    );
    return () => clearTimeout(timeout);
  }, [draft]);

  const open = (next: Rule) => {
    if (rule === null) {
      writeAddress(next, "pushState");
      isMapBehindRef.current = true;
    }
    setDraft({ rule: next });
  };

  const close = () => {
    if (isMapBehindRef.current) {
      window.history.back();
      return;
    }
    writeAddress(null, "replaceState");
    setDraft({ rule: null });
  };

  return { rule, open, close };
}
