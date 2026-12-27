import { ChevronDown } from "lucide-react";
import Link from "next/link";

import { WEBSITE_CATEGORIES, WEBSITES } from "@/lib/websites";

/** Complete index of websites for visitors and search crawlers. */
export function SiteIndex() {
  return (
    <details className="group mt-3 rounded-2xl bg-[#0b0b0d]" data-site-index>
      <summary className="flex cursor-pointer list-none items-center gap-4 rounded-2xl p-4 text-white/60 transition-colors duration-300 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-white sm:px-6 sm:py-5 [&::-webkit-details-marker]:hidden">
        <h2 className="flex-1 text-sm">
          <span className="font-bold text-white">Spoilers.</span> Full index of
          all {WEBSITES.length} websites
        </h2>
        <ChevronDown
          aria-hidden="true"
          className="size-4 shrink-0 transition-[rotate] duration-500 ease-out-expo group-open:rotate-180"
        />
      </summary>

      <div className="grid gap-10 px-4 pt-4 pb-8 sm:px-6">
        {WEBSITE_CATEGORIES.map(({ id, label }) => (
          <section key={id}>
            <h3 className="mb-4 font-mono text-xs tracking-[0.2em] text-white/50 uppercase">
              {label}
            </h3>
            <ul className="grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
              {WEBSITES.filter(({ category }) => category === id).map(
                ({ path, title, metadata }) => (
                  <li key={path}>
                    <Link
                      href={path}
                      prefetch={false}
                      className="rounded-xs text-sm font-bold decoration-white/60 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-white"
                    >
                      {title}
                    </Link>
                    <p className="mt-1 text-[0.8125rem] leading-5 text-white/60">
                      {metadata.description}
                    </p>
                  </li>
                ),
              )}
            </ul>
          </section>
        ))}
      </div>
    </details>
  );
}
