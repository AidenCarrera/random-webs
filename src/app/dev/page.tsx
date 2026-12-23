import type { Metadata } from "next";

import { DeveloperGate } from "./DeveloperGate";
import { WebsiteIndex } from "./WebsiteIndex";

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

export default function DeveloperWebsitesPage() {
  return (
    <DeveloperGate>
      <WebsiteIndex />
    </DeveloperGate>
  );
}
