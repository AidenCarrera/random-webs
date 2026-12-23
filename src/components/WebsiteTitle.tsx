"use client";

import { createContext, useContext } from "react";

const WebsiteTitleContext = createContext("Random Webs");

type WebsiteTitleProviderProps = {
  title: string;
  children: React.ReactNode;
};

/** Shares the registered title without bundling the registry into each site. */
export function WebsiteTitleProvider({
  title,
  children,
}: WebsiteTitleProviderProps) {
  return <WebsiteTitleContext value={title}>{children}</WebsiteTitleContext>;
}

export function useWebsiteTitle() {
  return useContext(WebsiteTitleContext);
}
