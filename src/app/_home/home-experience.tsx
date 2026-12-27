"use client";

import { useRevealedWebsites } from "@/lib/revealed-websites";
import type { WebsiteEntry } from "@/lib/websites";

import { DiscoveryLights } from "./discovery-lights";
import { ExploreButton } from "./explore-button";
import { useRandomWebsite } from "./use-random-website";
import { WebsiteCard } from "./website-card";

type HomeExperienceProps = {
  websites: Pick<WebsiteEntry, "path" | "title" | "blurb" | "colors">[];
};

export function HomeExperience({ websites }: HomeExperienceProps) {
  const { destination, visitRandom } = useRandomWebsite(websites);
  const discovered = new Set(useRevealedWebsites());
  if (destination) discovered.add(destination.path);

  return (
    <>
      {/* Leaves room for the discovery lights at the bottom of the first screen. */}
      <section className="flex min-h-[calc(100svh-7rem)] flex-col items-center justify-center gap-8 px-4 sm:gap-10">
        {/* The padding balances the space after the last letter. */}
        <h1 className="pl-[0.32em] text-center text-xl font-black tracking-[0.32em] uppercase sm:pl-[0.4em] sm:text-3xl sm:tracking-[0.4em]">
          Random Webs
        </h1>
        <ExploreButton destination={destination?.title} onClick={visitRandom} />
      </section>

      <section className="mx-auto max-w-7xl px-3 sm:px-8 lg:px-12">
        <DiscoveryLights websites={websites} discovered={discovered} />
        <div
          className="grid auto-rows-fr grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-3 xl:grid-cols-4"
          data-website-grid
        >
          {websites.map((website, index) => (
            <WebsiteCard
              key={website.path}
              website={website}
              number={index + 1}
              isDiscovered={discovered.has(website.path)}
            />
          ))}
        </div>
      </section>
    </>
  );
}
