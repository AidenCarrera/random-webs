import type { Metadata } from "next";
import Link from "next/link";

import { JsonLd } from "@/components/JsonLd";
import { createHomeJsonLd } from "@/lib/websiteMetadata";

import { HomeExperience } from "./_home/home-experience";
import { SiteIndex } from "./_home/site-index";

export const metadata: Metadata = {
  title: {
    absolute:
      "Random Webs - Interactive Web Experiments, Games and Simulations",
  },
};

const CURRENT_YEAR = new Date().getFullYear();

export default function Home() {
  return (
    <>
      <main className="relative min-h-screen overflow-hidden bg-[#050506] text-white">
        <HomeExperience>
          <SiteIndex />
        </HomeExperience>

        <footer className="relative mx-auto flex max-w-7xl flex-col items-center gap-2 px-6 pb-10 text-center sm:flex-row sm:justify-between sm:px-8 lg:px-12">
          <p className="text-[0.65rem] uppercase tracking-[0.22em] text-white/35">
            © {CURRENT_YEAR} Random Webs
          </p>
          <Link
            href="/privacy"
            className="rounded-sm text-[0.65rem] uppercase tracking-[0.22em] text-white/45 transition-colors duration-300 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
          >
            Privacy
          </Link>
        </footer>
      </main>
      <JsonLd data={createHomeJsonLd()} />
    </>
  );
}
