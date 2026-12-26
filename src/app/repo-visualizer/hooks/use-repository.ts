import { useEffect, useEffectEvent, useRef, useState } from "react";

import { parseGitLog } from "../lib/git-log";
import { parseRepository } from "../lib/github";
import type { History } from "../lib/history";
import { receiveHistory } from "../lib/wire";

const DEMO_LOG = "/repo-visualizer/demo-git-log.txt";

type Task = {
  signal: AbortSignal;
  /** From 0 to 1. The first call brings up the loading screen. */
  onProgress: (share: number) => void;
};

async function loadDemo({ signal, onProgress }: Task): Promise<History> {
  onProgress(0);
  const response = await fetch(DEMO_LOG, { signal });
  if (!response.ok) throw new Error("The demo didn't load. Try your own repo.");
  return { name: "random-webs", commits: parseGitLog(await response.text()) };
}

async function readLog(file: File): Promise<History> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  // PowerShell saves redirected output as UTF-16.
  const isWide = bytes[0] === 0xff && bytes[1] === 0xfe;
  const text = new TextDecoder(isWide ? "utf-16le" : "utf-8").decode(bytes);
  const commits = parseGitLog(text);
  if (commits.length === 0) {
    throw new Error(
      `There are no commits with file changes in ${file.name}. Make the log with the command below.`,
    );
  }
  return { name: file.name.replace(/\.\w+$/, ""), commits };
}

async function loadRepository(
  text: string,
  { signal, onProgress }: Task,
): Promise<History> {
  onProgress(0);
  const name = parseRepository(text);
  if (!name) {
    throw new Error("That doesn't look like a repository. Try owner/name.");
  }
  const response = await fetch(`/api/repo-visualizer/${name.toLowerCase()}`, {
    signal,
  }).catch((error: Error) => {
    if (signal.aborted) throw error;
    throw new Error("Can't load that. Check your connection.");
  });
  const { message } = response.ok
    ? {}
    : await response.json().catch(() => ({}));
  if (message) throw new Error(message);
  return receiveHistory(response, onProgress).catch((error: Error) => {
    if (signal.aborted) throw error;
    throw new Error("That didn't work. Try again in a moment.");
  });
}

/** Loads histories, and keeps the page's link pointing at the current one. */
export function useRepository() {
  /** The id is new for every load, even of the same history. */
  const [loaded, setLoaded] = useState<{ id: number; history: History } | null>(
    null,
  );
  /** The name is empty until it's known. */
  const [loading, setLoading] = useState<{
    name: string;
    share: number;
  } | null>({ name: "", share: 0 });
  const [error, setError] = useState<string | null>(null);
  const controllerRef = useRef<AbortController>(null);

  /** Resolves to false if it failed. A newer job cancels an older one. */
  const run = (job: (task: Task) => Promise<History>, name = "") => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    const { signal } = controller;
    const onProgress = (share: number) => {
      if (!signal.aborted) setLoading({ name, share });
    };
    return job({ signal, onProgress }).then(
      (next) => {
        if (signal.aborted) return true;
        setLoaded({ id: Date.now(), history: next });
        setLoading(null);
        setError(null);
        // Only a repository on GitHub can be shared as a link.
        const link = next.url ? `#${next.name}` : window.location.pathname;
        window.history.replaceState(null, "", link);
        return true;
      },
      (reason: unknown) => {
        if (signal.aborted) return true;
        setError(reason instanceof Error ? reason.message : String(reason));
        setLoading(null);
        return false;
      },
    );
  };

  const openDemo = () => run(loadDemo);
  const openRepository = (text: string) =>
    run((task) => loadRepository(text, task), parseRepository(text) ?? text);
  const cancel = () => {
    controllerRef.current?.abort();
    setLoading(null);
    setError(null);
  };

  /** Whatever the page's link asks for. */
  const openLink = useEffectEvent(() => {
    const linked = window.location.hash.slice(1);
    void (linked ? openRepository(linked) : openDemo());
  });

  useEffect(() => {
    openLink();
    window.addEventListener("hashchange", openLink);
    return () => {
      window.removeEventListener("hashchange", openLink);
      controllerRef.current?.abort();
    };
  }, []);

  return {
    loaded,
    loading,
    error,
    dismissError: () => setError(null),
    cancel,
    openDemo,
    openLog: (file: File) => run(() => readLog(file)),
    openRepository,
  };
}

export type Repository = ReturnType<typeof useRepository>;
