import type { Viewport } from "next";

import { WebsiteFrame } from "@/components/WebsiteFrame";
import { createWebsiteMetadata } from "@/lib/websiteMetadata";

export const metadata = createWebsiteMetadata("/olo-terminal");

// Android shrinks the page for its keyboard, which keeps the prompt in view.
export const viewport: Viewport = { interactiveWidget: "resizes-content" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <WebsiteFrame path="/olo-terminal">{children}</WebsiteFrame>;
}
