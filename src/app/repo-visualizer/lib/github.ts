import { estimateLines } from "./file-types";
import { limitFiles, type Change, type Commit, type History } from "./history";

const API = "https://api.github.com/repos";
const PAGE_SIZE = 100;
const MAX_PAGES = 60;
const MAX_SNAPSHOTS = 400;
/** The most of what's left of GitHub's hourly limit that one load may use. */
const SHARE_OF_LIMIT = 1 / 5;
/** Bigger repositories get fewer snapshots, since each lists every file. */
const MAX_ENTRIES = 500_000;
const MIN_SNAPSHOTS = 8;
const PARALLEL_REQUESTS = 6;
/** Git's hash for having no files at all, which GitHub claims not to know. */
const EMPTY_TREE = "4b825dc642cb6eb9a060e54bf8d69288fbee4904";

type GithubRepository = { full_name: string; html_url: string };
type GithubCommit = {
  sha: string;
  commit: {
    message: string;
    author: { name: string; date: string } | null;
    tree: { sha: string };
  };
  author: { login: string; avatar_url: string } | null;
  parents: { sha: string }[];
};
type GithubTree = {
  tree: { path: string; type: string; sha: string; size?: number }[];
  truncated: boolean;
};
/** The content hash of every file, by path. */
type Snapshot = Map<string, string>;

type LoadOptions = {
  /** Without it, GitHub only answers 60 requests an hour. */
  authorization?: string;
  signal: AbortSignal;
  /** From 0 to 1. Nothing can go wrong anymore once this is called. */
  onProgress: (share: number) => void;
};

/** Its message is meant for visitors. */
export class GithubError extends Error {
  readonly status: number;
  /** When GitHub wants to hear from us again. */
  readonly retryAt?: number;

  constructor(message: string, status: number, retryAt?: number) {
    super(message);
    this.status = status;
    this.retryAt = retryAt;
  }
}

/** Turns a link or `owner/name` into `owner/name`. */
export function parseRepository(text: string): string | null {
  const path = text
    .trim()
    .replace(/^(https?:\/\/)?(www\.)?github\.com\//i, "")
    .replace(/\.git$/, "");
  return /^[\w-]+\/(?!\.\.?(\/|$))[\w.-]+/.exec(path)?.[0] ?? null;
}

const isRefusal = ({ status }: Response) => status === 403 || status === 429;

function explain(response: Response, repository: string) {
  const { status, headers } = response;
  if (status === 404) {
    return new GithubError(
      `There is no public repository called ${repository}. For a private one, drop in a git log.`,
      404,
    );
  }
  if (status === 409) {
    return new GithubError(`${repository} doesn't have any commits yet.`, 404);
  }
  if (isRefusal(response)) {
    const isUsedUp = headers.get("x-ratelimit-remaining") === "0";
    const retryAt = isUsedUp
      ? Number(headers.get("x-ratelimit-reset")) * 1000
      : Date.now() + Number(headers.get("retry-after") ?? 60) * 1000;
    return new GithubError(
      "GitHub needs a break from us. Try again later, or drop in a git log.",
      429,
      retryAt,
    );
  }
  return new GithubError(
    `GitHub had a problem (error ${status}). Try again in a moment.`,
    502,
  );
}

/** Runs a job for every item, a few at a time. */
async function mapInTurns<Item, Result>(
  items: Item[],
  run: (item: Item) => Promise<Result>,
): Promise<Result[]> {
  const results: Result[] = [];
  const queue = items.entries();
  const work = async () => {
    for (const [index, item] of queue) results[index] = await run(item);
  };
  await Promise.all(Array.from({ length: PARALLEL_REQUESTS }, work));
  return results;
}

/** Evenly spaced numbers from 0 to `length - 1`, including both. */
function spread(length: number, count: number): number[] {
  if (length <= count) return Array.from({ length }, (_, index) => index);
  const gap = (length - 1) / (count - 1);
  return Array.from({ length: count }, (_, index) => Math.round(index * gap));
}

/** Follows first parents from the newest commit, skipping merged branches. */
function findMainline(commits: GithubCommit[]): number[] {
  const indexBySha = new Map(commits.map(({ sha }, index) => [sha, index]));
  const mainline: number[] = [];
  let index: number | undefined = 0;
  while (index !== undefined && index < commits.length) {
    mainline.push(index);
    const parent: string | undefined = commits[index].parents[0]?.sha;
    if (!parent) break;
    // The parent can be on a page that was skipped.
    index = indexBySha.get(parent) ?? index + PAGE_SIZE;
  }
  return mainline;
}

const getFileName = (path: string) => path.slice(path.lastIndexOf("/") + 1);

/** What it takes to get from one snapshot to the next. */
export function compare(before: Snapshot, after: Snapshot): Change[] {
  const gone = new Map<string, string[]>();
  for (const [path, hash] of before) {
    if (!after.has(path)) gone.set(hash, [...(gone.get(hash) ?? []), path]);
  }
  const changes: Change[] = [];
  for (const [path, hash] of after) {
    const oldHash = before.get(path);
    if (oldHash === hash) continue;
    // The same content under a new name was moved.
    const from = oldHash ? undefined : gone.get(hash)?.pop();
    if (from) changes.push({ kind: "moved", path, from });
    else changes.push({ kind: oldHash ? "modified" : "added", path });
  }

  // So was a file that changed on the way, if no other has its name.
  const added = changes.filter(({ kind }) => kind === "added");
  const addedByName = Map.groupBy(added, ({ path }) => getFileName(path));
  const goneByName = Map.groupBy([...gone.values()].flat(), getFileName);
  for (const [name, paths] of goneByName) {
    const arrivals = addedByName.get(name) ?? [];
    if (paths.length === 1 && arrivals.length === 1) {
      const [{ path }] = arrivals;
      changes[changes.indexOf(arrivals[0])] = {
        kind: "moved",
        path,
        from: paths[0],
      };
    } else {
      for (const path of paths) changes.push({ kind: "removed", path });
    }
  }
  return changes.toSorted((a, b) => a.path.localeCompare(b.path));
}

const toCommit = (
  { commit, author }: GithubCommit,
  changes: Change[],
): Commit => {
  const name = author?.login ?? commit.author?.name ?? "Unknown";
  return {
    date: commit.author?.date ?? "",
    message: commit.message.split("\n")[0],
    author: {
      id: name.toLowerCase(),
      name,
      avatarUrl: author ? `${author.avatar_url}&s=96` : undefined,
    },
    changes,
  };
};

/** Shares out changes when all we know is that these commits made them. */
const shareOut = (commits: GithubCommit[], changes: Change[]) =>
  commits.map((commit, index) => {
    const start = Math.floor((index * changes.length) / commits.length);
    const end = Math.floor(((index + 1) * changes.length) / commits.length);
    return toCommit(commit, changes.slice(start, end));
  });

/**
 * Loads a repository's whole life within GitHub's tight limits, by comparing
 * snapshots of its files along the main branch.
 */
export async function loadGithubHistory(
  repository: string,
  { authorization, signal, onProgress }: LoadOptions,
): Promise<History> {
  let isLimited = false;
  let isTruncated = false;
  /** In bytes, by content hash. */
  const sizes = new Map<string, number>();

  const request = async (path: string) => {
    const response = await fetch(`${API}/${repository}${path}`, {
      headers: {
        Accept: "application/vnd.github+json",
        ...(authorization && { Authorization: authorization }),
      },
      cache: "no-store",
      signal,
    }).catch((error: Error) => {
      if (signal.aborted) throw error;
      throw new GithubError("Can't reach GitHub. Try again in a moment.", 502);
    });
    isLimited ||= isRefusal(response);
    if (!response.ok) throw explain(response, repository);
    return response;
  };
  const requestPage = (page: number) =>
    request(`/commits?per_page=${PAGE_SIZE}&page=${page}`);
  const requestSnapshot = async ({
    commit,
  }: GithubCommit): Promise<Snapshot> => {
    const { sha } = commit.tree;
    if (sha === EMPTY_TREE) return new Map();
    const response = await request(`/git/trees/${sha}?recursive=1`);
    const { tree, truncated }: GithubTree = await response.json();
    isTruncated ||= truncated;
    const files = tree.filter(({ type }) => type === "blob");
    for (const { sha: hash, size = 0 } of files) sizes.set(hash, size);
    return new Map(files.map((file) => [file.path, file.sha]));
  };
  const countLines = (snapshot: Snapshot, path: string) =>
    estimateLines(path, sizes.get(snapshot.get(path) ?? "") ?? 0);

  const about = await request("");
  const { full_name: name, html_url: url }: GithubRepository =
    await about.json();
  const remaining = Number(about.headers.get("x-ratelimit-remaining"));
  const budget = Math.floor(remaining * SHARE_OF_LIMIT);
  const maxPages = Math.min(MAX_PAGES, Math.max(1, Math.floor(budget / 4)));

  const firstPage = await requestPage(1);
  const lastPage = Number(
    /[?&]page=(\d+)>; rel="last"/.exec(
      firstPage.headers.get("link") ?? "",
    )?.[1] ?? 1,
  );
  const pages = spread(lastPage, maxPages).slice(1);
  const commits: GithubCommit[] = [
    await firstPage.json(),
    ...(await mapInTurns(pages, async (page) =>
      (await requestPage(page + 1)).json(),
    )),
  ].flat();
  if (commits.length === 0) {
    throw new GithubError(`${name} doesn't have any commits yet.`, 404);
  }

  const mainline = findMainline(commits);
  const newest = await requestSnapshot(commits[0]);
  if (newest.size === 0) {
    throw new GithubError(`${name} doesn't have any files.`, 404);
  }
  const count = Math.min(
    MAX_SNAPSHOTS,
    Math.max(
      MIN_SNAPSHOTS,
      Math.min(budget, Math.floor(MAX_ENTRIES / (newest.size + 1))),
    ),
  );
  const stops = spread(mainline.length, count).map((index) => mainline[index]);

  const snapshots = new Map([[stops[0], newest]]);
  // Coarse steps first. If the limit hits, what's there still spans everything.
  const getCoarseness = (index: number) => index & -index;
  const byCoarseness = [...stops.entries()]
    .slice(1)
    .toSorted(([a], [b]) => getCoarseness(b) - getCoarseness(a))
    .map(([, stop]) => stop);
  // The very first commit matters most.
  const order = new Set([...stops.slice(1).slice(-1), ...byCoarseness]);
  let tried = 0;
  await mapInTurns([...order], async (stop) => {
    if (isLimited) return;
    try {
      snapshots.set(stop, await requestSnapshot(commits[stop]));
    } catch (error) {
      if (signal.aborted) throw error;
      // The snapshots around it make up for it.
    }
    onProgress(++tried / order.size);
  });

  // Newest first until here, oldest first from here on.
  const history: Commit[] = [];
  let before: Snapshot = new Map();
  let start = commits.length;
  let isSampled = isTruncated || lastPage > pages.length + 1;
  for (const stop of [...snapshots.keys()].toSorted((a, b) => b - a)) {
    const after = snapshots.get(stop)!;
    const stretch = commits.slice(stop, start).toReversed();
    isSampled ||= stretch.length > 1;
    const changes = compare(before, after).map((change) => {
      const from = change.kind === "moved" ? change.from : change.path;
      const lines = countLines(after, change.path) - countLines(before, from);
      return lines ? { ...change, lines } : change;
    });
    history.push(...shareOut(stretch, changes));
    before = after;
    start = stop;
  }
  const changed = history.filter(({ changes }) => changes.length > 0);
  return { name, url, isSampled, commits: limitFiles(changed) };
}
