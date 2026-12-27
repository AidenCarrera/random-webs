import type { Metadata, Viewport } from "next";
import Link from "next/link";

import { JsonLd } from "@/components/JsonLd";
import { createHomeJsonLd } from "@/lib/websiteMetadata";
import { WEBSITES } from "@/lib/websites";

import { HomeExperience } from "./_home/home-experience";
import { SiteIndex } from "./_home/site-index";

export const metadata: Metadata = {
  title: {
    absolute:
      "Random Webs - Interactive Web Experiments, Games and Simulations",
  },
};

export const viewport: Viewport = {
  colorScheme: "dark",
  themeColor: "#050506",
};

const CURRENT_YEAR = new Date().getFullYear();

// Keeps the long search descriptions out of the browser bundle.
const CARDS = WEBSITES.map(({ path, title, blurb, colors }) => ({
  path,
  title,
  blurb,
  colors,
}));

export default function Home() {
  return (
    <main className="min-h-screen bg-[#050506] text-white">
      <HomeExperience websites={CARDS} />

      <div className="mx-auto max-w-7xl px-3 sm:px-8 lg:px-12">
        <SiteIndex />
        <footer className="flex items-center justify-between px-2 py-8 text-xs text-white/50">
          <p>© {CURRENT_YEAR} Random Webs</p>
          <Link
            href="/privacy"
            className="rounded-xs transition-colors duration-300 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
          >
            Privacy
          </Link>
        </footer>
      </div>

      <JsonLd data={createHomeJsonLd()} />
    </main>
  );
}
