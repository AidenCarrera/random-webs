import {
  createWebsiteJsonLd,
  getRegisteredWebsite,
} from "@/lib/websiteMetadata";

import { HomeBadge } from "./HomeBadge";
import { JsonLd } from "./JsonLd";
import { MarkDiscovered } from "./MarkDiscovered";
import { WebsiteTitleProvider } from "./WebsiteTitle";

type WebsiteFrameProps = {
  path: string;
  children: React.ReactNode;
};

/** Shared wrapper providing home navigation, discovery tracking, and JSON-LD. */
export function WebsiteFrame({ path, children }: WebsiteFrameProps) {
  const website = getRegisteredWebsite(path);

  return (
    <>
      <WebsiteTitleProvider title={website.title}>
        {children}
      </WebsiteTitleProvider>
      <HomeBadge
        corner={website.homeLink}
        mobileCorner={website.homeLinkMobile}
      />
      <MarkDiscovered path={path} />
      <JsonLd data={createWebsiteJsonLd(website)} />
    </>
  );
}
