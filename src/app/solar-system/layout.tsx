import type { Viewport } from "next";

import { WebsiteFrame } from "@/components/WebsiteFrame";
import { createWebsiteMetadata } from "@/lib/websiteMetadata";

export const metadata = createWebsiteMetadata("/solar-system");
// Space goes all the way behind a phone's notch.
export const viewport: Viewport = { viewportFit: "cover" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <WebsiteFrame path="/solar-system">{children}</WebsiteFrame>;
}
