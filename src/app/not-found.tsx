"use client";

import dynamic from "next/dynamic";

// Next.js includes this file in every page, so the contents load on demand.
export default dynamic(() => import("./_home/not-found-page"));
