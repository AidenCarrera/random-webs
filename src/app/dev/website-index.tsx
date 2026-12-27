"use client";

import { CornerDownLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { startTransition, useState, ViewTransition } from "react";

import type { WebsiteEntry } from "@/lib/websites";

type WebsiteIndexProps = {
  websites: Pick<WebsiteEntry, "path" | "title" | "colors" | "lastModified">[];
};

const ORDERS = [
  { label: "A–Z", isNewestFirst: false },
  { label: "Newest", isNewestFirst: true },
];

export function WebsiteIndex({ websites }: WebsiteIndexProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [isNewestFirst, setIsNewestFirst] = useState(false);

  const search = query.trim().toLowerCase();
  const matches = websites
    .filter(({ title, path }) =>
      `${title} ${path}`.toLowerCase().includes(search),
    )
    .sort(
      (a, b) =>
        (isNewestFirst ? b.lastModified.localeCompare(a.lastModified) : 0) ||
        a.title.localeCompare(b.title, "en"),
    );

  const reorder = (next: boolean) => {
    const isCalm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (isCalm) setIsNewestFirst(next);
    // A transition lets the cards glide to their new places.
    else startTransition(() => setIsNewestFirst(next));
  };

  return (
    <div className="mx-auto max-w-7xl px-3 pb-16 sm:px-8 lg:px-12">
      <h1 className="px-2 pt-12 text-2xl font-black tracking-[0.1em] uppercase sm:pt-16 sm:text-4xl">
        Website Index
      </h1>

      <search className="sticky top-0 z-10 bg-linear-to-b from-[#050506] from-75% px-2 pt-6 pb-8">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (matches.length > 0) router.push(matches[0].path);
          }}
          className="flex items-center gap-5 border-b-2 border-white/20 transition-colors duration-300 focus-within:border-white"
        >
          <input
            type="search"
            aria-label="Find a website"
            placeholder="Find a website"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            autoFocus
            autoComplete="off"
            enterKeyHint="go"
            className="min-w-0 flex-1 py-3 text-lg outline-none placeholder:text-white/40 sm:text-xl [&::-webkit-search-cancel-button]:hidden"
          />
          <p
            role="status"
            className="font-mono text-xs text-white/60 tabular-nums"
          >
            {matches.length}
            <span className="sr-only"> websites</span>
          </p>
          <div role="group" aria-label="Order" className="flex gap-1 text-sm">
            {ORDERS.map(({ label, isNewestFirst: value }) => (
              <button
                key={label}
                type="button"
                aria-pressed={value === isNewestFirst}
                onClick={() => reorder(value)}
                className="rounded-full px-3 py-1.5 text-white/60 transition-colors duration-300 hover:text-white aria-pressed:bg-white/12 aria-pressed:text-white"
              >
                {label}
              </button>
            ))}
          </div>
        </form>
      </search>

      <ul className="grid gap-2 sm:grid-cols-2 sm:gap-3 lg:grid-cols-3 xl:grid-cols-4">
        {matches.map(({ path, title, colors, lastModified }, index) => {
          const opensOnEnter = search !== "" && index === 0;

          return (
            <ViewTransition key={path} default="none" update="auto">
              <li>
                <Link
                  href={path}
                  prefetch={false}
                  onPointerEnter={() => router.prefetch(path)}
                  className="group relative isolate flex items-end justify-between gap-4 overflow-hidden rounded-2xl bg-[#0b0b0d] px-5 py-4 transition-[scale] duration-300 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-white active:scale-98"
                >
                  {/* The lights come on one by one. */}
                  <span
                    aria-hidden="true"
                    className={`absolute inset-0 -z-10 animate-in mask-t-from-0% transition-opacity duration-500 fade-in group-hover:opacity-70 ${opensOnEnter ? "opacity-70" : "opacity-35"}`}
                    style={{
                      backgroundImage: `linear-gradient(90deg, ${colors.join()})`,
                      animationDelay: `${index * 15}ms`,
                    }}
                  />
                  <span className="min-w-0">
                    <span className="block truncate font-bold">{title}</span>
                    <span className="mt-1 block truncate font-mono text-xs text-white/65">
                      {path}
                    </span>
                  </span>
                  {opensOnEnter ? (
                    <CornerDownLeft
                      aria-label="Opens with Enter"
                      className="size-4 shrink-0"
                    />
                  ) : (
                    <time className="shrink-0 font-mono text-xs text-white/65">
                      {lastModified}
                    </time>
                  )}
                </Link>
              </li>
            </ViewTransition>
          );
        })}
      </ul>

      {matches.length === 0 && (
        <p className="px-2 text-white/60">Nothing by that name.</p>
      )}
    </div>
  );
}
