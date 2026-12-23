import { useRouter } from "next/navigation";
import { useState } from "react";

import {
  markWebsiteRevealed,
  readRevealedWebsites,
} from "@/lib/revealed-websites";
import { WEBSITES } from "@/lib/websites";

// Prefers undiscovered websites, so nothing repeats until everything is found.
function pickRandomWebsitePath() {
  const revealed = readRevealedWebsites();
  const undiscovered = WEBSITES.filter(({ path }) => !revealed.includes(path));
  const candidates = undiscovered.length > 0 ? undiscovered : WEBSITES;

  return candidates[Math.floor(Math.random() * candidates.length)].path;
}

export function useRandomWebsite() {
  const router = useRouter();
  const [destination, setDestination] = useState<string | null>(null);

  const visitRandomWebsite = () => {
    const path = pickRandomWebsitePath();
    markWebsiteRevealed(path);
    setDestination(path);
    router.prefetch(path);

    // Hold briefly so the loading state is visible.
    window.setTimeout(() => router.push(path), 500);
  };

  return { destination, visitRandomWebsite };
}
