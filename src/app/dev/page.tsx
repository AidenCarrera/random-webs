import type { Metadata, Viewport } from "next";

import { WEBSITES } from "@/lib/websites";

import { PasswordGate } from "./password-gate";
import { WebsiteIndex } from "./website-index";

export const metadata: Metadata = {
  title: "Developer Websites Index",
  alternates: {
    canonical: "/dev",
  },
  robots: {
    index: false,
    follow: false,
  },
};

export const viewport: Viewport = {
  colorScheme: "dark",
  themeColor: "#050506",
};

const INDEXED_WEBSITES = WEBSITES.map(
  ({ path, title, colors, lastModified }) => ({
    path,
    title,
    colors,
    lastModified,
  }),
);

export default function DeveloperPage() {
  return (
    <main className="min-h-screen bg-[#050506] text-white">
      <PasswordGate>
        <WebsiteIndex websites={INDEXED_WEBSITES} />
      </PasswordGate>
    </main>
  );
}
