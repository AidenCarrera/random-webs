# Project Instructions

- Windows project using fnm, Node.js, and pnpm. Don't use npm, npx, yarn, or direct `node_modules` binaries.
- Validate with `pnpm check`, or use individual pnpm scripts or `pnpm exec`.
- If pnpm fails, diagnose the actual error instead of switching environments or using workarounds.
- Never leave a range slider with the browser's default look. Style its track and thumb to suit the site.
- Keep tests few and worth their upkeep. Browser tests are only for what breaks in a browser and a visitor would notice, usually one per site. Don't test wording, default values, tuning numbers, exact pixels, or what a unit test already covers. Pull request checks have to stay under 5 minutes.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
