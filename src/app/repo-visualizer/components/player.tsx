import { X } from "lucide-react";
import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import { ExportPreviewModal } from "@/components/ExportPreviewModal";
import { isTypingTarget } from "@/lib/keyboard";

import type { FrameName } from "../lib/frame";
import type { History } from "../lib/history";
import type { Item } from "../lib/overlay";
import type { Shape } from "../lib/physics";
import { Runner } from "../lib/runner";
import { Show } from "../lib/show";
import { File, type Folder } from "../lib/tree";
import type { Look, Viewer } from "../lib/viewer";
import { FilmDialog } from "./film-dialog";
import { Hint } from "./hint";
import { SharePanel } from "./share-panel";
import { TopBar } from "./top-bar";
import { Transport } from "./transport";
import { TreeCanvas } from "./tree-canvas";
import { ViewPanel } from "./view-panel";

const SPEEDS = [0.05, 0.1, 0.25, 0.5, 1, 2, 4, 8];
const KEY_ZOOM = 1.3;

/** Starts right away, or shows the finished tree to those who prefer calm. */
function createShow(history: History) {
  const show = new Show(history);
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    show.seek(history.commits.length);
  } else {
    show.play();
  }
  return show;
}

function toggleFullscreen() {
  if (document.fullscreenElement) void document.exitFullscreen();
  // iPhones don't have it.
  else void document.documentElement.requestFullscreen?.();
}

type PlayerProps = {
  history: History;
  onOpenRepository: () => void;
};

export function Player({ history, onOpenRepository }: PlayerProps) {
  const viewerRef = useRef<Viewer>(null);
  const openRef = useRef<HTMLDivElement>(null);
  const timelineRef = useRef<HTMLDivElement>(null);
  const [show] = useState(() => createShow(history));
  const summary = useSyncExternalStore(show.subscribe, show.getSummary);
  const [speed, setSpeed] = useState(1);
  const [shape, setShape] = useState<Shape>("tree");
  const [look, setLook] = useState<Look>({
    by: "type",
    spotlight: null,
    areNamesShown: true,
  });
  const [subject, setSubject] = useState<Folder | Runner | null>(null);
  /** In percent, or null when not filming. */
  const [filmed, setFilmed] = useState<number | null>(null);
  const [film, setFilm] = useState<{ blob: Blob; url: string } | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  const { commits, name, url } = history;
  const fileName = `${name.replace(/[^\w.-]+/g, "-")}-history`;
  const isFilming = filmed !== null;

  const focus = (next: Folder | Runner | null) => {
    viewerRef.current?.focus(next);
    setSubject(next);
  };

  const select = (item: Item | null) => {
    const next = item instanceof File ? item.folder : item;
    // The root is the whole tree, and a miss shouldn't undo any zooming.
    if (next instanceof Runner || next?.parent) focus(next);
    else if (next || subject) focus(null);
  };

  const toggle = () => {
    if (show.summary.isPlaying) show.pause();
    else show.play();
  };

  const changeSpeed = (next: number) => {
    show.setSpeed(next);
    setSpeed(next);
  };

  const changeShape = (next: Shape) => {
    show.setShape(next);
    setShape(next);
  };

  const takePhoto = async (frame: FrameName) => {
    show.pause();
    setFailure(null);
    try {
      const blob = await viewerRef.current!.takePhoto(frame);
      setPhoto(URL.createObjectURL(blob));
    } catch {
      setFailure("The picture didn't work out. Try a smaller window.");
    }
  };

  const startFilm = async (frame: FrameName) => {
    focus(null);
    setFailure(null);
    setFilmed(0);
    try {
      const blob = await viewerRef.current!.startFilm(frame);
      if (blob) setFilm({ blob, url: URL.createObjectURL(blob) });
    } catch {
      setFailure("This browser can't record a film.");
    }
    setFilmed(null);
    show.setSpeed(speed);
  };

  const updateTimeline = () => {
    const played = (show.progress / commits.length) * 100;
    timelineRef.current?.style.setProperty("--played", `${played}%`);
    // Frames keep coming for a moment after a film is done.
    setFilmed((now) => (now === null ? null : Math.round(played)));
  };

  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
    const { target, key } = event;
    const isBusy = photo || document.querySelector("dialog[open]");
    if (event.ctrlKey || event.metaKey || event.altKey || isBusy) return;
    if (isFilming) {
      if (key === "Escape") viewerRef.current?.cancelFilm();
      return;
    }
    // The timeline only needs the arrows. Everything else is free to use.
    const isSlider =
      target instanceof HTMLInputElement && target.type === "range";
    if (isTypingTarget(target) && !isSlider && key !== "Escape") return;

    if (key === "ArrowRight" && !isSlider) show.seek(summary.cursor + 1);
    else if (key === "ArrowLeft" && !isSlider) show.seek(summary.cursor - 1);
    else if (key === "+" || key === "=") viewerRef.current?.zoomBy(KEY_ZOOM);
    else if (key === "-") viewerRef.current?.zoomBy(1 / KEY_ZOOM);
    else if (event.repeat) return;
    else if (key === " " && !(target instanceof HTMLButtonElement)) {
      event.preventDefault();
      toggle();
    } else if (key === "Escape" || key === "0") focus(null);
    else if (key === "r") show.seek(0);
    else if (key === "f") toggleFullscreen();
  });

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <>
      <TreeCanvas
        show={show}
        viewerRef={viewerRef}
        openRef={openRef}
        look={look}
        isFilming={isFilming}
        onFrame={updateTimeline}
        onSelect={select}
        onError={() => setFailure("This browser can't draw the tree.")}
      />

      {/* Darker at the edges, to keep the text readable up close. */}
      <div
        className={`pointer-events-none absolute inset-0 flex flex-col gap-3 bg-[linear-gradient(to_bottom,rgb(4_6_11/0.75),transparent_16%,transparent_68%,rgb(4_6_11/0.85))] pt-[max(1rem,env(safe-area-inset-top))] pr-[max(1rem,env(safe-area-inset-right))] pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] sm:px-[max(1.75rem,env(safe-area-inset-left))] sm:pt-6 sm:pb-6 lg:bg-[linear-gradient(to_bottom,rgb(4_6_11/0.75),transparent_16%,transparent_68%,rgb(4_6_11/0.85)),linear-gradient(to_right,rgb(4_6_11/0.92)_4rem,transparent_20rem)] [&_:is(button,input,a,label)]:pointer-events-auto ${isFilming ? "invisible" : ""}`}
      >
        <TopBar
          history={history}
          summary={summary}
          viewPanelId="view-panel"
          sharePanelId="share-panel"
          onOpenRepository={onOpenRepository}
          onWholeTree={() => focus(null)}
          onFullscreen={toggleFullscreen}
        />

        <div className="flex min-h-0 flex-1">
          <ViewPanel
            id="view-panel"
            history={history}
            summary={summary}
            runners={show.runners}
            shape={shape}
            onShapeChange={changeShape}
            look={look}
            onLookChange={(change) => setLook({ ...look, ...change })}
            onFollow={focus}
          />
          <div
            ref={openRef}
            className="flex min-w-0 flex-1 flex-col items-center justify-end gap-2"
          >
            {failure && (
              <p role="alert" className="m-auto text-(--alarm)">
                {failure}
              </p>
            )}
            {subject ? (
              <button
                type="button"
                onClick={() => focus(null)}
                className="flex max-w-full items-center gap-2 rounded-full border border-white/12 bg-(--night)/80 py-2 pr-3 pl-4 text-sm font-medium backdrop-blur-md transition-colors hover:border-white/30"
              >
                <span className="truncate">
                  {subject instanceof Runner
                    ? `Following ${subject.author.name}`
                    : subject.path}
                </span>
                <X
                  aria-label="Back to the whole tree"
                  className="size-4 shrink-0"
                />
              </button>
            ) : (
              <Hint />
            )}
          </div>
        </div>

        <Transport
          timelineRef={timelineRef}
          commits={commits}
          summary={summary}
          runners={show.runners}
          speed={speed}
          speeds={SPEEDS}
          onSpeedChange={changeSpeed}
          onToggle={toggle}
          onSeek={(cursor) => show.seek(cursor)}
        />
      </div>

      <SharePanel
        id="share-panel"
        onPhoto={(frame) => void takePhoto(frame)}
        onFilm={(frame) => void startFilm(frame)}
      />

      {isFilming && (
        <div className="absolute inset-x-0 bottom-[max(1.25rem,env(safe-area-inset-bottom))] flex justify-center">
          <button
            type="button"
            onClick={() => viewerRef.current?.cancelFilm()}
            className="flex items-center gap-3 rounded-full bg-(--night)/85 px-5 py-2.5 text-sm font-medium tabular-nums backdrop-blur-md"
          >
            <span className="size-2.5 animate-pulse rounded-full bg-[#fb7185]" />
            Filming {filmed}%<span className="text-(--muted)">Cancel</span>
          </button>
        </div>
      )}

      {film && (
        <FilmDialog
          film={film}
          fileName={fileName}
          onClose={() => {
            URL.revokeObjectURL(film.url);
            setFilm(null);
          }}
        />
      )}

      {photo && (
        <ExportPreviewModal
          title="Repository Snapshot"
          description={
            url
              ? "Save the picture, or share a link that grows this same tree."
              : "Save the picture to show it off."
          }
          fileName={`${fileName}.png`}
          imageAlt={`The history of ${name} as a tree of light`}
          imageSrc={photo}
          socialTitle={`Watch ${name} grow from its first commit.`}
          onClose={() => {
            URL.revokeObjectURL(photo);
            setPhoto(null);
          }}
        />
      )}
    </>
  );
}
