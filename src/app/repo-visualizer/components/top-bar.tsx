import {
  ChevronsUpDown,
  Focus,
  Maximize,
  Share2,
  SlidersHorizontal,
} from "lucide-react";

import type { History } from "../lib/history";
import type { Summary } from "../lib/show";
import { formatLines } from "../lib/statistics";

const TOOL =
  "grid size-10 place-items-center rounded-full text-(--pale) transition-colors hover:bg-white/8 hover:text-white [&_svg]:size-5";
const NOTE =
  "underline decoration-white/20 underline-offset-4 transition-colors hover:text-white";

const count = (
  amount: number,
  one: string,
  many: string,
  text = amount.toLocaleString("en"),
) => (
  <span>
    <b className="font-semibold text-(--bright)">{text}</b>{" "}
    {amount === 1 ? one : many}
  </span>
);

type TopBarProps = {
  history: History;
  summary: Summary;
  viewPanelId: string;
  sharePanelId: string;
  onOpenRepository: () => void;
  onWholeTree: () => void;
  onFullscreen: () => void;
};

/** Whose tree this is, and what to do with it. */
export function TopBar({
  history,
  summary: { files, folders, people, lines },
  viewPanelId,
  sharePanelId,
  onOpenRepository,
  onWholeTree,
  onFullscreen,
}: TopBarProps) {
  const { name, url, isSampled } = history;
  const slash = name.indexOf("/") + 1;

  return (
    // On a phone held sideways, the tree gets the space between.
    <header className="flex items-start gap-2 [@media(max-height:30rem)]:-mb-20 [@media(max-height:30rem)]:h-17">
      {/* The home badge goes above. */}
      <div className="min-w-0 pt-7 sm:pt-5">
        <h1 className="text-xl leading-tight font-bold tracking-tight font-stretch-expanded sm:text-3xl">
          <button
            type="button"
            title="Open another repository"
            onClick={onOpenRepository}
            className="group flex max-w-full items-center gap-2 text-left"
          >
            <span className="truncate">
              <span className="font-medium text-(--muted)">
                {name.slice(0, slash)}
              </span>
              {name.slice(slash)}
            </span>
            <ChevronsUpDown
              aria-hidden="true"
              className="size-4 shrink-0 text-(--muted) transition-colors group-hover:text-white sm:size-5"
            />
          </button>
        </h1>
        <p
          aria-label="Statistics"
          className="mt-1 flex flex-wrap gap-x-3 text-xs text-(--muted) tabular-nums sm:mt-2 sm:text-sm"
        >
          {count(
            lines,
            "line of code",
            "lines of code",
            formatLines(lines, history),
          )}
          {count(files, "file", "files")}
          {count(folders, "folder", "folders")}
          {count(people, "person", "people")}
        </p>
        {url && (
          <p className="mt-1.5 flex flex-wrap gap-x-3 text-xs text-(--muted)">
            <a href={url} target="_blank" rel="noreferrer" className={NOTE}>
              On GitHub
            </a>
            {isSampled && (
              <button type="button" onClick={onOpenRepository} className={NOTE}>
                Sampled, so who changed what is a guess
              </button>
            )}
          </p>
        )}
      </div>

      <div className="-mt-2.5 -mr-2.5 ml-auto flex">
        <button
          type="button"
          aria-label="View"
          popoverTarget={viewPanelId}
          className={`${TOOL} lg:hidden`}
        >
          <SlidersHorizontal aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label="Whole tree"
          title="Whole tree (0)"
          onClick={onWholeTree}
          className={TOOL}
        >
          <Focus aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label="Share"
          title="Take a picture or a film"
          popoverTarget={sharePanelId}
          className={TOOL}
        >
          <Share2 aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label="Fullscreen"
          title="Fullscreen (F)"
          onClick={onFullscreen}
          className={`${TOOL} hidden sm:grid`}
        >
          <Maximize aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}
