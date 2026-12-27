import type { WebsiteEntry } from "@/lib/websites";

type DiscoveryLightsProps = {
  websites: Pick<WebsiteEntry, "path" | "colors">[];
  discovered: Set<string>;
};

/** One light per website, in its own color once discovered. */
export function DiscoveryLights({
  websites,
  discovered,
}: DiscoveryLightsProps) {
  const count = websites.filter(({ path }) => discovered.has(path)).length;

  return (
    <div className="sticky top-0 z-10 flex items-center gap-4 bg-linear-to-b from-[#050506] from-60% px-2 pt-5 pb-7 font-mono text-xs font-medium text-white/60 sm:gap-6">
      <p className="hidden tracking-[0.2em] uppercase sm:block">Discovered</p>
      <div
        role="progressbar"
        aria-label="Websites discovered"
        aria-valuemin={0}
        aria-valuemax={websites.length}
        aria-valuenow={count}
        className="flex h-1 flex-1 gap-0.5 sm:gap-1.5"
      >
        {websites.map(({ path, colors }, index) => (
          <span
            key={path}
            className="flex-1 overflow-hidden rounded-full bg-white/12"
          >
            <span
              className={`block h-full transition-opacity duration-700 ${discovered.has(path) ? "" : "opacity-0"}`}
              style={{
                backgroundImage: `linear-gradient(90deg, ${colors.join()})`,
                transitionDelay: `${index * 25}ms`,
              }}
            />
          </span>
        ))}
      </div>
      <p className="tracking-[0.12em] tabular-nums">
        <span className="text-white">{String(count).padStart(2, "0")}</span>
        {" / "}
        {websites.length}
      </p>
    </div>
  );
}
