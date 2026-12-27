import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { readRevealedWebsites } from "@/lib/revealed-websites";
import type { WebsiteEntry } from "@/lib/websites";

type Destination = Pick<WebsiteEntry, "path" | "title">;

// Long enough to see where you are going.
const DEPARTURE_MS = 900;

// Prefers undiscovered websites, so nothing repeats until everything is found.
function pickRandomWebsite(websites: Destination[]) {
  const revealed = readRevealedWebsites();
  const undiscovered = websites.filter(({ path }) => !revealed.includes(path));
  const candidates = undiscovered.length > 0 ? undiscovered : websites;

  return candidates[Math.floor(Math.random() * candidates.length)];
}

export function useRandomWebsite(websites: Destination[]) {
  const router = useRouter();
  const [destination, setDestination] = useState<Destination | null>(null);

  useEffect(() => {
    if (!destination) return;
    router.prefetch(destination.path);
    const timer = setTimeout(() => router.push(destination.path), DEPARTURE_MS);
    return () => clearTimeout(timer);
  }, [destination, router]);

  return {
    destination,
    visitRandom: () => setDestination(pickRandomWebsite(websites)),
  };
}
