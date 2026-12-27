import {
  GithubError,
  loadGithubHistory,
  parseRepository,
} from "@/app/repo-visualizer/lib/github";
import { sendHistory } from "@/app/repo-visualizer/lib/wire";

export const maxDuration = 60;

/** Fresh for a day, then refreshed behind the scenes for a week. */
const CACHE = "public, s-maxage=86400, stale-while-revalidate=604800";
const HOUR = 3_600_000;
/** Only counts what isn't cached yet. */
const LOADS_PER_HOUR = 20;

// ponytail: counted by each server instance, so a few extra can slip through.
// A rate limit rule in Vercel's firewall would be exact.
let loads = new Map<string, number>();
let nextHour = 0;
let pausedUntil = 0;

function isGreedy(visitor: string) {
  if (Date.now() >= nextHour) {
    loads = new Map();
    nextHour = Date.now() + HOUR;
  }
  const count = (loads.get(visitor) ?? 0) + 1;
  loads.set(visitor, count);
  return count > LOADS_PER_HOUR;
}

const refuse = (message: string, status: number) =>
  Response.json(
    { message },
    { status, headers: { "Cache-Control": "no-store" } },
  );

/** The app can only see what's public, so nothing private can leak. */
function getAuthorization() {
  const { GITHUB_CLIENT_ID: id, GITHUB_CLIENT_SECRET: secret } = process.env;
  if (!id || !secret) return undefined;
  return `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`;
}

export async function GET(
  request: Request,
  { params }: RouteContext<"/api/repo-visualizer/[owner]/[name]">,
) {
  const { owner, name } = await params;
  const repository = `${owner}/${name}`;
  if (parseRepository(repository) !== repository) {
    return refuse("That doesn't look like a repository. Try owner/name.", 400);
  }
  if (Date.now() < pausedUntil) {
    return refuse(
      "GitHub needs a break from us. Try again later, or drop in a git log.",
      429,
    );
  }
  const visitor = request.headers.get("x-forwarded-for") ?? "";
  if (isGreedy(visitor)) {
    return refuse(
      "That's a lot of repositories. Try again in an hour, or drop in a git log.",
      429,
    );
  }

  try {
    const stream = await sendHistory((onProgress) =>
      loadGithubHistory(repository, {
        authorization: getAuthorization(),
        signal: request.signal,
        onProgress,
      }),
    );
    return new Response(stream, {
      headers: {
        "Cache-Control": CACHE,
        // Vercel doesn't compress the type that's meant for lines of JSON.
        "Content-Type": "text/plain; charset=utf-8",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    if (!(error instanceof GithubError)) throw error;
    pausedUntil = error.retryAt ?? 0;
    return refuse(error.message, error.status);
  }
}
