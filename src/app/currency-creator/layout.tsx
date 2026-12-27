import { WebsiteFrame } from "@/components/WebsiteFrame";
import { createWebsiteMetadata } from "@/lib/websiteMetadata";

export const metadata = createWebsiteMetadata("/currency-creator");

export default function Layout({ children }: { children: React.ReactNode }) {
  return <WebsiteFrame path="/currency-creator">{children}</WebsiteFrame>;
}
