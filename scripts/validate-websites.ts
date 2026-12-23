import fs from "node:fs";
import path from "node:path";

import { WEBSITES } from "../src/lib/websites.ts";

const appDirectory = path.resolve(import.meta.dirname, "../src/app");
const unregisteredRoutes = new Set(["/dev", "/privacy"]);
const routePattern = /^\/[a-z0-9]+(?:-[a-z0-9]+)*$/;
const isoDatePattern = /^\d{4}-\d{2}-\d{2}$/;

const errors: string[] = [];
const registeredPaths = new Set<string>();

for (const website of WEBSITES) {
  if (!routePattern.test(website.path)) {
    errors.push(`Invalid website path: '${website.path}'.`);
  }

  if (registeredPaths.has(website.path)) {
    errors.push(`Duplicate website path: '${website.path}'.`);
  }

  registeredPaths.add(website.path);

  if (!isoDatePattern.test(website.lastModified)) {
    errors.push(
      `Invalid lastModified date for '${website.path}': '${website.lastModified}'.`,
    );
  }

  const { title, blurb, metadata } = website;
  const copy = [title, blurb, metadata.title, metadata.description];
  if (copy.some((text) => !text.trim())) {
    errors.push(`Website copy is incomplete for '${website.path}'.`);
  }

  const pagePath = path.join(appDirectory, website.path, "page.tsx");
  const layoutPath = path.join(appDirectory, website.path, "layout.tsx");

  if (!fs.existsSync(pagePath)) {
    errors.push(`Registered website page is missing: ${pagePath}`);
  }

  if (!fs.existsSync(layoutPath)) {
    errors.push(`Registered website layout is missing: ${layoutPath}`);
    continue;
  }

  const layoutSource = fs.readFileSync(layoutPath, "utf8");

  if (!layoutSource.includes(`createWebsiteMetadata("${website.path}")`)) {
    errors.push(
      `Website layout does not use its registered metadata: ${layoutPath}`,
    );
  }

  if (!layoutSource.includes(`<WebsiteFrame path="${website.path}">`)) {
    errors.push(
      `Website layout does not render its WebsiteFrame: ${layoutPath}`,
    );
  }
}

for (const entry of fs.readdirSync(appDirectory)) {
  const route = `/${entry}`;

  if (
    fs.existsSync(path.join(appDirectory, entry, "page.tsx")) &&
    !registeredPaths.has(route) &&
    !unregisteredRoutes.has(route)
  ) {
    errors.push(`Page route is not registered in WEBSITES: '${route}'.`);
  }
}

if (errors.length > 0) {
  console.error(errors.map((error) => `- ${error}`).join("\n"));
  process.exitCode = 1;
} else {
  console.log(`Validated ${WEBSITES.length} registered websites.`);
}
