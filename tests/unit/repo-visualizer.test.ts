import { afterEach, describe, expect, test, vi } from "vitest";

import {
  LOG_COMMAND,
  parseGitLog,
  parseRename,
} from "../../src/app/repo-visualizer/lib/git-log";
import {
  compare,
  loadGithubHistory,
  parseRepository,
} from "../../src/app/repo-visualizer/lib/github";
import {
  limitFiles,
  type Change,
  type Commit,
} from "../../src/app/repo-visualizer/lib/history";
import { Paint, PAINTS } from "../../src/app/repo-visualizer/lib/paint";
import { SHAPES } from "../../src/app/repo-visualizer/lib/physics";
import { getPulse } from "../../src/app/repo-visualizer/lib/pulse";
import { Schedule } from "../../src/app/repo-visualizer/lib/schedule";
import { Show } from "../../src/app/repo-visualizer/lib/show";
import { getRecords } from "../../src/app/repo-visualizer/lib/statistics";
import {
  receiveHistory,
  sendHistory,
} from "../../src/app/repo-visualizer/lib/wire";

const createCommit = (changes: Change[], author = "ada"): Commit => ({
  date: "2026-01-01T00:00:00.000Z",
  message: "Change things",
  author: { id: author, name: author },
  changes,
});
const add = (path: string): Change => ({ kind: "added", path });

const COMMITS = [
  createCommit([add("README.md"), add("src/index.ts"), add("src/old/a.css")]),
  createCommit([add("docs/one.md"), add("docs/two.md")], "grace"),
  createCommit([
    { kind: "moved", from: "src/old/a.css", path: "src/new/a.css" },
    { kind: "removed", path: "docs/one.md" },
    { kind: "modified", path: "src/index.ts" },
  ]),
];

const getFiles = (show: Show) =>
  show.tree.files
    .filter(({ isAlive }) => isAlive)
    .map(({ path }) => path)
    .toSorted();

describe("git logs", () => {
  const LOG = `commit 2222222222
Author: Grace <grace@example.com>
Date:   2026-02-01T10:00:00+01:00

    Move and remove

4	1	src/{old => new}/a.css
0	9	docs/one.md
 rename src/{old => new}/a.css (90%)
 delete mode 100644 docs/one.md

commit 1111111111 (HEAD -> main)
Author: Ada <ada@example.com>
Date:   2026-01-01T10:00:00+01:00

    Start

    With a longer explanation.

12	0	docs/one.md
-	-	"src/old/caf\\303\\251.png"
 create mode 100644 docs/one.md

commit 0000000000
Merge: 111 222
Author: Ada <ada@example.com>
Date:   2026-01-01T09:00:00+01:00

    Merge without changes
`;

  test("reads commits, oldest first", () => {
    const [first, second, ...rest] = parseGitLog(LOG);
    expect(rest).toEqual([]);
    expect(first).toMatchObject({
      message: "Start",
      author: { name: "Ada" },
      lines: { added: 12, removed: 0 },
      changes: [
        { kind: "added", path: "docs/one.md" },
        { kind: "modified", path: "src/old/café.png" },
      ],
    });
    expect(second.changes).toEqual([
      { kind: "moved", from: "src/old/a.css", path: "src/new/a.css", lines: 3 },
      { kind: "removed", path: "docs/one.md" },
    ]);
  });

  test("puts commits from the same second in order", () => {
    const sameTime = LOG.replace(/2026-02-01T10/, "2026-01-01T10");
    expect(parseGitLog(sameTime)[0].message).toBe("Start");
  });

  test("reads Windows line endings, and rejects other files", () => {
    expect(parseGitLog(LOG.replaceAll("\n", "\r\n"))).toHaveLength(2);
    expect(parseGitLog("Just some notes")).toEqual([]);
    expect(LOG_COMMAND).toContain("--numstat --summary");
  });

  test.each([
    ["a.ts => b.ts", { from: "a.ts", to: "b.ts" }],
    ["src/{ => lib}/a.ts", { from: "src/a.ts", to: "src/lib/a.ts" }],
    ["{app => src/app}/a.ts", { from: "app/a.ts", to: "src/app/a.ts" }],
    [
      "{{cookiecutter.slug}}/{a.py => b.py}",
      { from: "{{cookiecutter.slug}}/a.py", to: "{{cookiecutter.slug}}/b.py" },
    ],
    [
      '"src/\\303\\251.txt" => "src/100%.txt"',
      { from: "src/é.txt", to: "src/100%.txt" },
    ],
    ["a.ts", null],
  ])("reads the rename %s", (path, expected) => {
    expect(parseRename(path)).toEqual(expected);
  });
});

describe("GitHub", () => {
  afterEach(() => vi.unstubAllGlobals());

  test.each([
    ["pmndrs/zustand", "pmndrs/zustand"],
    ["https://github.com/vercel/next.js/tree/main", "vercel/next.js"],
    [" github.com/a/b.git ", "a/b"],
    ["zustand", null],
    ["https://example.com/a/b", null],
    ["a/..", null],
    ["a/../b", null],
  ])("understands %s", (text, expected) => {
    expect(parseRepository(text)).toBe(expected);
  });

  test("tells moved files apart from new ones, even identical twins", () => {
    const before = new Map([
      ["a/1.txt", "same"],
      ["a/2.txt", "same"],
      ["kept.txt", "kept"],
      ["edited.txt", "old"],
    ]);
    const after = new Map([
      ["b/1.txt", "same"],
      ["kept.txt", "kept"],
      ["edited.txt", "new"],
      ["fresh.txt", "fresh"],
    ]);
    expect(compare(before, after)).toEqual([
      { kind: "removed", path: "a/1.txt" },
      { kind: "moved", path: "b/1.txt", from: "a/2.txt" },
      { kind: "modified", path: "edited.txt" },
      { kind: "added", path: "fresh.txt" },
    ]);
  });

  test("follows files that change while they move, unless it's a guess", () => {
    const before = new Map([
      ["old/app.ts", "1"],
      ["old/index.ts", "2"],
      ["other/index.ts", "3"],
    ]);
    const after = new Map([
      ["new/app.ts", "4"],
      ["new/index.ts", "5"],
    ]);
    expect(compare(before, after)).toEqual([
      { kind: "moved", path: "new/app.ts", from: "old/app.ts" },
      { kind: "added", path: "new/index.ts" },
      { kind: "removed", path: "old/index.ts" },
      { kind: "removed", path: "other/index.ts" },
    ]);
  });

  const EMPTY_TREE = "4b825dc642cb6eb9a060e54bf8d69288fbee4904";

  /** A repository that gains one file per commit. */
  function stubGithub(length: number, remaining = 60, firstTree = "sha0") {
    const shas = Array.from({ length }, (_, index) => `sha${index}`);
    const answer = (body: unknown, status = 200) =>
      new Response(JSON.stringify(body), {
        status,
        headers: { "x-ratelimit-remaining": String(Math.max(0, remaining)) },
      });
    const fetchStub = vi.fn(async (url: string) => {
      if (--remaining < 0) return answer({}, 403);
      if (url.includes("/commits")) {
        return answer(
          shas
            .map((sha, index) => ({
              sha,
              commit: {
                message: `Commit ${index}\n\nMore`,
                author: { name: "Ada", date: "2026-01-01T00:00:00Z" },
                tree: { sha: index ? sha : firstTree },
              },
              author: { login: "ada", avatar_url: "https://example.com/a?v=4" },
              parents: index ? [{ sha: shas[index - 1] }] : [],
            }))
            .toReversed(),
        );
      }
      if (url.includes(EMPTY_TREE)) return answer({}, 404);
      const sha = /trees\/sha(\d+)/.exec(url)?.[1];
      if (!sha) {
        return answer({ full_name: "ada/repo", html_url: "https://x.test" });
      }
      return answer({
        tree: shas.slice(0, Number(sha) + 1).map((name) => ({
          path: `src/${name}.ts`,
          type: "blob",
          sha: name,
          size: 360,
        })),
      });
    });
    vi.stubGlobal("fetch", fetchStub);
    return fetchStub;
  }
  const load = (onProgress = (_share: number) => {}) =>
    loadGithubHistory("ada/repo", {
      signal: new AbortController().signal,
      onProgress,
    });

  test("loads a small repository commit by commit", async () => {
    stubGithub(5);
    const { commits, isSampled, name } = await load();
    expect(name).toBe("ada/repo");
    expect(isSampled).toBe(false);
    expect(commits.map(({ message }) => message)).toEqual(
      [0, 1, 2, 3, 4].map((index) => `Commit ${index}`),
    );
    expect(commits[2].changes).toEqual([{ ...add("src/sha2.ts"), lines: 10 }]);
  });

  test("copes with a first commit without files", async () => {
    stubGithub(5, 60, EMPTY_TREE);
    const { commits } = await load();
    expect(commits.map(({ message }) => message)).toEqual(
      [1, 2, 3, 4].map((index) => `Commit ${index}`),
    );
  });

  test("samples when the limit is low, without losing files", async () => {
    const fetchStub = stubGithub(90);
    const { commits, isSampled } = await load();
    expect(isSampled).toBe(true);
    expect(fetchStub.mock.calls.length).toBeLessThan(20);
    expect(commits.flatMap(({ changes }) => changes)).toHaveLength(90);
  });

  test("shows every commit of a normal one when there's plenty", async () => {
    stubGithub(90, 5000);
    const { commits, isSampled } = await load();
    expect(isSampled).toBe(false);
    expect(commits).toHaveLength(90);
  });

  test("makes do with fewer snapshots when the limit hits", async () => {
    stubGithub(90, 6);
    const { commits } = await load();
    expect(commits.flatMap(({ changes }) => changes)).toHaveLength(90);
  });

  test("gets by without a snapshot that fails", async () => {
    const answer = stubGithub(5);
    vi.stubGlobal("fetch", async (url: string) =>
      url.includes("sha2") ? new Response("", { status: 502 }) : answer(url),
    );
    const shares: number[] = [];
    const { commits } = await load((share) => shares.push(share));
    expect(commits.flatMap(({ changes }) => changes)).toHaveLength(5);
    expect(shares).toEqual([0.25, 0.5, 0.75, 1]);
  });

  test("explains what went wrong", async () => {
    stubGithub(5, 0);
    await expect(load()).rejects.toThrow("needs a break");
    vi.stubGlobal("fetch", async () => new Response("{}", { status: 404 }));
    await expect(load()).rejects.toThrow("no public repository");
  });
});

describe("sending histories", () => {
  const HISTORY = { name: "ada/repo", commits: COMMITS };

  test("arrives in one piece, after the progress", async () => {
    const stream = await sendHistory(async (onProgress) => {
      for (const share of [0.1, 0.101, 0.5, 1]) onProgress(share);
      return HISTORY;
    });
    const shares: number[] = [];
    const received = await receiveHistory(new Response(stream), (share) =>
      shares.push(share),
    );
    expect(received).toEqual(HISTORY);
    expect(shares).toEqual([0.1, 0.5, 1]);
  });

  test("throws early errors, and cuts off after late ones", async () => {
    const fail = async () => {
      throw new Error("Nope");
    };
    await expect(sendHistory(fail)).rejects.toThrow("Nope");
    const stream = await sendHistory(async (onProgress) => {
      onProgress(0.5);
      return fail();
    });
    await expect(
      receiveHistory(new Response(stream), () => {}),
    ).rejects.toThrow();
  });
});

describe("histories", () => {
  test("keep the busiest files when there are too many", () => {
    const commits = [
      createCommit([add("busy.ts"), add("quiet.ts")]),
      createCommit([{ kind: "modified", path: "busy.ts" }]),
      createCommit([{ kind: "modified", path: "quiet.ts" }]),
      createCommit([{ kind: "modified", path: "busy.ts" }]),
    ];
    const limited = limitFiles(commits, 1);
    expect(limited).toHaveLength(3);
    expect(limited[0].changes).toEqual([add("busy.ts")]);
  });

  test("say goodbye to files that move out of sight", () => {
    const commits = [
      createCommit([add("kept.ts")]),
      createCommit([{ kind: "modified", path: "kept.ts" }]),
      createCommit([{ kind: "moved", from: "kept.ts", path: "dropped.ts" }]),
    ];
    expect(limitFiles(commits, 1).at(-1)!.changes).toEqual([
      { kind: "removed", path: "kept.ts" },
    ]);
  });

  test("fit into the timeline, however long", () => {
    const commits = Array.from({ length: 1000 }, () => COMMITS[0]);
    const pulse = getPulse(commits);
    expect(pulse).toHaveLength(160);
    expect(Math.max(...pulse.map(({ added }) => added))).toBe(1);
    expect(new Schedule(commits).total).toBeLessThan(110);
  });

  test("remember their busiest day and longest streak", () => {
    const commits = [1, 9, 3, 3, 2, 8].map((day) => ({
      ...COMMITS[0],
      date: new Date(2026, 0, day, 12).toISOString(),
    }));
    const records = getRecords(commits);
    expect(records.map(({ longestStreak }) => longestStreak)).toEqual([
      1, 1, 1, 1, 3, 3,
    ]);
    expect(records.at(-1)).toMatchObject({
      busiest: { date: commits[3].date, commits: 2 },
      age: 9,
    });
  });

  test("count a commit as started only once it has", () => {
    const schedule = new Schedule(COMMITS);
    expect(schedule.getCursor(0)).toBe(0);
    COMMITS.forEach((_, index) => {
      const start = schedule.getStart(index);
      expect(schedule.getCursor(start)).toBe(index);
      expect(schedule.getCursor(start + 0.01)).toBe(index + 1);
    });
    expect(schedule.getProgress(schedule.total)).toBe(COMMITS.length);
  });
});

describe("the show", () => {
  const create = () => new Show({ name: "test", commits: COMMITS });
  const playToEnd = (show: Show) => {
    show.play();
    for (let frame = 0; frame < 3000 && show.summary.isPlaying; frame++) {
      show.update(1 / 60);
    }
  };

  test("ends up with the same files played or skipped", () => {
    const played = create();
    playToEnd(played);
    const skipped = create();
    skipped.seek(COMMITS.length);

    expect(played.summary.isPlaying).toBe(false);
    expect(getFiles(played)).toEqual([
      "README.md",
      "docs/two.md",
      "src/index.ts",
      "src/new/a.css",
    ]);
    expect(getFiles(skipped)).toEqual(getFiles(played));
    expect(skipped.summary).toEqual(played.summary);
    expect(played.summary).toMatchObject({ files: 4, folders: 3, people: 2 });
  });

  test("keeps overlapping commits in order when there are thousands", () => {
    const commits = Array.from({ length: 3000 }, (_, index) => {
      const path = `src/${index % 40}.ts`;
      const isRemoval = Math.floor(index / 40) % 3 === 2;
      return createCommit([
        ...Array.from({ length: 5 }, (_, other) => add(`${index}/${other}`)),
        isRemoval ? { kind: "removed", path } : add(path),
      ]);
    }).map((commit, index, all) =>
      // Each commit also cleans up after the one before.
      index === 0
        ? commit
        : {
            ...commit,
            changes: [
              ...commit.changes,
              ...all[index - 1].changes
                .slice(0, 5)
                .map(({ path }): Change => ({ kind: "removed", path })),
            ],
          },
    );
    const played = new Show({ name: "long", commits });
    played.setSpeed(8);
    played.play();
    while (played.summary.isPlaying) played.update(1 / 10);
    const skipped = new Show({ name: "long", commits });
    skipped.seek(commits.length);
    expect(getFiles(played)).toEqual(getFiles(skipped));
  });

  test("keeps the same people when going back", () => {
    const show = create();
    show.seek(3);
    const grace = show.runners.get("grace");
    show.seek(1);
    expect(show.runners.has("grace")).toBe(false);
    show.seek(2);
    expect(show.runners.get("grace")).toBe(grace);
  });

  test("forgets who owned a file that was replaced", () => {
    const show = new Show({
      name: "test",
      commits: [
        createCommit([add("a.ts")]),
        createCommit([add("b.ts")], "grace"),
        createCommit([{ kind: "moved", from: "b.ts", path: "a.ts" }], "grace"),
      ],
    });
    show.seek(3);
    expect(show.summary.authorCounts.get("ada")).toBe(0);
    expect(show.summary.authorCounts.get("grace")).toBe(1);
  });

  test("counts lines of code through edits, moves, and removals", () => {
    const show = new Show({
      name: "test",
      commits: [
        createCommit([
          { ...add("a.js"), lines: 10 },
          { ...add("b.css"), lines: 5 },
        ]),
        // The same file again, from another branch.
        createCommit([{ ...add("a.js"), lines: 12 }]),
        createCommit([
          { kind: "moved", from: "a.js", path: "a.ts", lines: -2 },
        ]),
        createCommit([{ kind: "removed", path: "b.css", lines: -5 }]),
        createCommit([{ ...add("b.css"), lines: 1 }]),
      ],
    });
    const totals = [1, 2, 3, 4, 5, 1].map((cursor) => {
      show.seek(cursor);
      return show.summary.lines;
    });
    expect(totals).toEqual([15, 17, 15, 10, 11, 15]);
    show.seek(5);
    expect(show.summary.longest).toEqual({ path: "a.ts", count: 10 });
    expect(show.summary.mostEdited).toEqual({ path: "a.ts", count: 3 });
  });

  test("goes back in time, and survives a jump in the middle of a commit", () => {
    const show = create();
    show.play();
    for (let frame = 0; frame < 90; frame++) show.update(1 / 60);
    show.seek(1);
    expect(getFiles(show)).toEqual([
      "README.md",
      "src/index.ts",
      "src/old/a.css",
    ]);
    expect(show.summary.people).toBe(1);
    show.seek(99);
    expect(show.summary.cursor).toBe(COMMITS.length);
    show.seek(-1);
    expect(getFiles(show)).toEqual([]);
  });

  test("starts over when played again after the end", () => {
    const show = create();
    playToEnd(show);
    show.play();
    expect(show.summary).toMatchObject({ cursor: 0, isPlaying: true });
  });

  test("leaves files where they are when new ones join them", () => {
    const show = new Show({
      name: "test",
      commits: [
        createCommit([add("src/b.ts"), add("src/c.ts")]),
        createCommit([add("src/a.css")]),
      ],
    });
    /** Where the first two are in their folder, once everything is at rest. */
    const getPlaces = () => {
      for (let frame = 0; frame < 400; frame++) show.update(1 / 60);
      expect(show.isMoving).toBe(false);
      return show.tree.files
        .slice(0, 2)
        .map(({ position, folder }) => position.clone().sub(folder.position));
    };
    show.seek(1);
    const before = getPlaces();
    show.seek(2);
    getPlaces().forEach((place, index) =>
      expect(place.distanceTo(before[index])).toBeLessThan(1),
    );
  });

  test("keeps files clear of their folder's icon", () => {
    const files = Array.from({ length: 40 }, (_, index) => index);
    const show = new Show({
      name: "test",
      commits: [
        createCommit(
          files.flatMap((file) => [add(`${file}.ts`), add(`src/${file}.ts`)]),
        ),
      ],
    });
    show.seek(1);
    for (let frame = 0; frame < 400; frame++) show.update(1 / 60);
    for (const { position, folder } of show.tree.files) {
      expect(position.distanceTo(folder.position)).toBeGreaterThan(
        folder.icon + 2,
      );
    }
  });

  test.each(PAINTS)("counts every file once around the root by %s", (by) => {
    const show = create();
    show.seek(COMMITS.length);
    const paint = new Paint();
    paint.by = by;
    const shares = paint.getShares(show);
    const total = shares.reduce((sum, { count }) => sum + count, 0);
    expect(total).toBe(getFiles(show).length);
  });

  test.each(SHAPES)("untangles a big %s", (shape) => {
    const folders = Array.from({ length: 60 }, (_, index) => index);
    const show = new Show({
      name: "big",
      commits: [
        createCommit(
          folders.flatMap((folder) => [
            add(`src/part${folder % 6}/f${folder}/a.ts`),
            add(`src/part${folder % 6}/f${folder}/b.ts`),
          ]),
        ),
      ],
    });
    show.setShape(shape);
    show.seek(1);
    for (let frame = 0; frame < 240; frame++) show.update(1 / 30);

    const placed = show.tree.folders;
    for (const { position } of placed) {
      expect(Number.isFinite(position.length())).toBe(true);
    }
    for (const [index, folder] of placed.entries()) {
      for (const other of placed.slice(index + 1)) {
        expect(folder.position.distanceTo(other.position)).toBeGreaterThan(8);
      }
    }
  });
});
