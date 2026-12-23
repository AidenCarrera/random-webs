import { ArrowUpRight } from "lucide-react";
import Link from "next/link";

import { WEBSITES } from "@/lib/websites";

const ALPHABETICAL_WEBSITES = [...WEBSITES].sort((a, b) =>
  a.title.localeCompare(b.title, "en"),
);

export function WebsiteIndex() {
  return (
    <main className="relative min-h-screen overflow-hidden bg-[#050506] px-4 py-12 text-slate-100 sm:px-8 sm:py-16">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-96 bg-[radial-gradient(60rem_20rem_at_50%_-4rem,rgba(34,211,238,0.1),transparent_70%)]"
      />
      <div className="relative mx-auto max-w-6xl">
        <header className="flex flex-col gap-4 px-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-3xl font-black uppercase tracking-[0.1em] text-white sm:text-4xl">
              Website Index
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-400">
              Alphabetical quick navigation for every website in the collection.
            </p>
          </div>
          <p className="font-mono text-xs tabular-nums tracking-[0.2em] text-white/40">
            {ALPHABETICAL_WEBSITES.length}
          </p>
        </header>

        <ul className="mt-10 grid gap-2 sm:grid-cols-2 sm:gap-3 lg:grid-cols-3">
          {ALPHABETICAL_WEBSITES.map((website, index) => (
            <li
              key={website.path}
              className="animate-in fade-in duration-500 [--rw-enter-translate-y:12px]"
              style={{ animationDelay: `${index * 20}ms` }}
            >
              <Link
                href={website.path}
                className="group relative flex items-center justify-between gap-4 overflow-hidden rounded-[1.4rem] border border-white/8 bg-white/3 px-5 py-4 transition-[transform,border-color,background-color] duration-300 hover:-translate-y-0.5 hover:border-white/25 hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <div
                  className={`absolute inset-0 bg-linear-to-br opacity-20 transition-opacity duration-300 group-hover:opacity-40 ${website.accent}`}
                />
                <div
                  className={`absolute inset-x-0 top-0 h-px bg-linear-to-r opacity-75 ${website.accent}`}
                />
                <div className="relative min-w-0">
                  <p className="truncate text-lg font-semibold text-white">
                    {website.title}
                  </p>
                  <p className="mt-1 truncate font-mono text-xs text-slate-400">
                    {website.path}
                  </p>
                </div>
                <ArrowUpRight
                  aria-hidden="true"
                  className="relative h-4 w-4 shrink-0 text-white/40 transition-[transform,color] duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-white"
                />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
