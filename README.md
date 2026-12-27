# Random Webs

Random Webs is my collection of small interactive websites built with Next.js. Every page explores a different idea, from music tools and visualizers to simulations, games, and other experiments that I thought would be fun to build.

The home page sends you to a random site and keeps track of the ones you've already visited. All site information lives in a single registry that's also used to generate metadata, the sitemap, validation scripts, and automated tests.

## Stack

- Next.js 16 and React 19
- TypeScript 7
- Tailwind CSS 4 and CSS Modules
- Tone.js and Motion
- Three.js and Matter.js
- Vitest and Playwright

## Requirements

- Node.js 26.x (`.node-version` pins 26.15.1)
- pnpm 12.x (the project pins pnpm 12.30.1)
- FFmpeg on `PATH` if you plan to normalize audio
- Chrome, a GPU, and [uv](https://docs.astral.sh/uv/) if you plan to render the telegraph

## Setup

```bash
git clone https://github.com/AidenCarrera/random-webs.git
cd random-webs
pnpm install
pnpm dev
```

The development server runs at http://localhost:3000.

To make the development server available to phones and other devices on your local network, run:

```bash
pnpm dev:mobile
```

Then open `http://<your-computer's-local-IP>:3000` on the other device. Your firewall may prompt you to allow Node.js access to private networks.

For local metadata and origin settings, copy `.env.example` to `.env.local`.

| Variable                                   | Use                                                                                                                                             |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `SITE_URL`                                 | Base URL for metadata, canonical links, the sitemap, and robots output. Server-side only. Use `http://localhost:3000` for local development.    |
| `ALLOWED_DEV_ORIGINS`                      | Optional comma-separated origins allowed by the Next.js development server.                                                                     |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | Optional GitHub OAuth app that Repo Visualizer loads public repositories with. Server-side only. Without it, GitHub allows 60 requests an hour. |

## Commands

| Command                      | What it does                                                      |
| ---------------------------- | ----------------------------------------------------------------- |
| `pnpm dev`                   | Starts the development server.                                    |
| `pnpm dev:mobile`            | Starts the development server for mobile testing.                 |
| `pnpm build`                 | Creates a production build.                                       |
| `pnpm start`                 | Starts an existing production build.                              |
| `pnpm format`                | Formats every file with Prettier.                                 |
| `pnpm format:check`          | Checks formatting with Prettier.                                  |
| `pnpm lint`                  | Runs Oxlint.                                                      |
| `pnpm typecheck`             | Generates Next.js route types, then runs TypeScript.              |
| `pnpm validate:websites`     | Checks registry entries, pages, layouts, and metadata wiring.     |
| `pnpm test`                  | Runs the Vitest unit tests.                                       |
| `pnpm check`                 | Runs formatting, lint, type, unit test, and website checks.       |
| `pnpm test:smoke`            | Runs Playwright against the development server.                   |
| `pnpm test:smoke:production` | Builds the app and runs Playwright against the production server. |
| `pnpm open:websites`         | Opens registered websites alphabetically in the default browser.  |
| `pnpm normalize:lofi`        | Normalizes top-level Lofi Pixel Study audio files with FFmpeg.    |
| `pnpm render:telegraph`      | Renders the Morse Code telegraph images.                          |
| `pnpm render:signs`          | Renders the signs of the Typing Racer city.                       |
| `pnpm generate:demo-log`     | Rebuilds the Repo Visualizer demo from this repository's history. |
| `pnpm update:last-modified`  | Updates each site's `lastModified` date. Runs with `pnpm build`.  |

## Testing

`pnpm test` runs the unit tests in `tests/unit/`. They cover the logic behind the games, simulations, and tools, and need no browser or server. Use `pnpm exec vitest` to rerun them as files change. They live outside `src/app/` so that editing a test doesn't update a site's `lastModified` date.

For the smoke tests, install Playwright's Chromium browser after installing dependencies:

```bash
pnpm exec playwright install chromium
```

`pnpm test:smoke` reuses a running development server or starts one on port 3100. It checks every registered site for a successful response, a document title, console errors, and uncaught page errors. Many sites also have a test of the main thing you do there, and there are checks for the home page, the developer index, the not-found route, and sharing and saving from the export preview.

The tests are there to catch what a review misses, not to cover every feature. Logic belongs in a unit test. A browser test has to earn its time by covering something that only breaks in a browser, and that a visitor would notice.

```bash
# Limit the registry-wide route checks to sites changed since HEAD
pnpm test:smoke --changed

# Test a server that is already running
pnpm test:smoke --base-url http://localhost:3000

# Pass options through to Playwright
pnpm test:smoke --headed

# Build and test the production server
pnpm test:smoke:production
```

On pull requests and pushes to `main`, GitHub Actions runs `pnpm check` in one job, and the smoke tests against a production build in two more, each with half of the tests. The jobs run at the same time to keep pull requests under 5 minutes. When a smoke test fails, its Playwright HTML report is uploaded as an artifact.

## Opening sites manually

Start the development server first, then run one of these commands:

```bash
# Open every registered site
pnpm open:websites

# Open sites with staged, unstaged, or untracked changes
pnpm open:websites --changed

# Print the changed URLs without opening them
pnpm open:websites --changed --dry-run

# Point the script at another server
pnpm open:websites --base-url http://localhost:3100
```

The changed-site check watches `src/app/<route>/` and `public/<route>/`.

## Adding a site

1. Create `src/app/<route>/page.tsx`. Route names must use lowercase kebab-case.
2. Create `src/app/<route>/layout.tsx`, call `createWebsiteMetadata("/<route>")`, and wrap the children in `<WebsiteFrame path="/<route>">`. The frame adds the home link, discovery tracking, and structured data.
3. Add the site to `WEBSITES` in `src/lib/websites.ts`. Include its path, title, category, blurb, two colors from the site itself, SEO title, and description. The home link sits top-left by default; if the site has a title there, set `homeLink` (and `homeLinkMobile` for phone widths) to `"bottom-left"`, or to another corner when that one is taken too.
4. Put route-specific public files in `public/<route>/`. Shared fonts belong in `public/fonts/`.
5. Use Tailwind for small styles and `styles.module.css` for route-specific CSS.
6. Run `pnpm check` and the relevant smoke tests.

Every registered site needs both `page.tsx` and `layout.tsx`. `pnpm validate:websites` catches missing files, metadata mismatches, duplicate paths, and unregistered routes. `/dev` and `/privacy` are the only page routes intentionally left out of the registry.

## Developer index

`/dev` lists every registered site, alphabetically or newest first. Type to filter the list and press Enter to open the first match. It's hidden from search indexing and can be unlocked with `olo`. The browser remembers the unlock, making it easier to test.

## Audio normalization

`pnpm normalize:lofi` processes top-level `.mp3`, `.wav`, `.ogg`, and `.m4a` files in `public/lofi-pixel-study/`. It uses FFmpeg's two-pass loudness normalization, targets -14 LUFS, and writes new files to `public/lofi-pixel-study/normalized/`. Existing output files are skipped.

```bash
# See which files would be processed
pnpm normalize:lofi --dry-run

# Normalize the files
pnpm normalize:lofi

# List every available option
pnpm normalize:lofi --help
```

## Rendering the telegraph

The Morse Code telegraph is a 3D scene in `scripts/telegraph/`, path-traced to the images in `public/morse-code/`. The page places its controls on top, so moving one means changing it in both `scripts/telegraph/layouts.js` and the site's `styles.module.css`, then rendering again:

```bash
# Quick, rougher preview in another folder
pnpm render:telegraph --samples 16 --output-dir test-results/telegraph

# Final images
pnpm render:telegraph
```

The textures are CC0, from [Poly Haven](https://polyhaven.com) and [ambientCG](https://ambientcg.com).

## Structure

```text
.github/workflows/ci.yml    CI workflow
public/                     Static files, assets, and fonts
scripts/                    Maintenance and test scripts
src/app/                    Routes, layouts, and route components
src/components/             Shared React components
src/lib/websites.ts         Website registry, metadata, and shared site configuration
src/lib/websiteMetadata.ts  Shared metadata helper
tests/                      Playwright smoke and interaction tests
tests/unit/                 Vitest unit tests
```
