import { useSyncExternalStore } from "react";

import { MOBILE_VIEWPORT_QUERY } from "../constants";

function subscribe(onChange: () => void) {
  const query = window.matchMedia(MOBILE_VIEWPORT_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

const isMobileViewport = () => window.matchMedia(MOBILE_VIEWPORT_QUERY).matches;

export function useIsMobileViewport() {
  return useSyncExternalStore(subscribe, isMobileViewport, () => false);
}
