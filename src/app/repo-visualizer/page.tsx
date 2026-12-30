"use client";

import { X } from "lucide-react";
import localFont from "next/font/local";
import { useRef } from "react";

import { LoadingScreen } from "./components/loading-screen";
import { Player } from "./components/player";
import { RepositoryDialog } from "./components/repository-dialog";
import { useRepository } from "./hooks/use-repository";

const monaSans = localFont({
  src: "../../../public/fonts/mona-sans-variable-latin.woff2",
  weight: "200 900",
  declarations: [{ prop: "font-stretch", value: "75% 125%" }],
});

/** Lets go of buttons after a click, so the space bar plays again. */
function blurAfterClick(event: React.MouseEvent) {
  const isMouseClick = event.detail > 0;
  if (isMouseClick && event.target instanceof Element) {
    event.target.closest("button")?.blur();
  }
}

export default function RepoVisualizer() {
  const repository = useRepository();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { loaded, loading, error } = repository;
  const openDialog = () => dialogRef.current?.showModal();

  return (
    // The home badge lines up with the name of the repository below it.
    <main
      className={`${monaSans.className} relative h-dvh touch-manipulation [--alarm:#ff9aa8] [--bright:#f4f7ff] [--muted:#93a2c2] [--night:#0a1020] [--pale:#cfdcff] overflow-hidden bg-radial-[at_50%_45%] from-[#131c33] to-[#04060b] text-(--bright) select-none [&~[data-home-badge]]:left-[max(1rem,env(safe-area-inset-left))]! sm:[&~[data-home-badge]]:left-[max(1.75rem,env(safe-area-inset-left))]!`}
      onClick={blurAfterClick}
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        const [file] = event.dataTransfer.files;
        if (!file) return;
        void repository.openLog(file).then((isOpen) => {
          if (isOpen) dialogRef.current?.close();
        });
      }}
    >
      {loading && (
        <LoadingScreen
          {...loading}
          onCancel={loaded ? repository.cancel : undefined}
        />
      )}

      {!loading && loaded && (
        <Player
          key={loaded.id}
          history={loaded.history}
          onOpenRepository={openDialog}
        />
      )}

      {!loading && loaded && error && (
        <div
          role="alert"
          className="absolute inset-x-4 top-32 mx-auto flex w-fit max-w-md items-center gap-3 rounded-2xl bg-(--night)/90 py-2 pr-2 pl-5 text-sm text-(--alarm) backdrop-blur-md"
        >
          {error}
          <button
            type="button"
            aria-label="Close message"
            onClick={repository.dismissError}
            className="grid size-8 shrink-0 place-items-center rounded-full transition-colors hover:text-white"
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        </div>
      )}

      {!loading && !loaded && (
        <div
          role="status"
          className="absolute inset-0 grid place-content-center justify-items-center gap-5 px-6 text-center"
        >
          <span className="size-4 rounded-full bg-[#e8efff] opacity-30" />
          <p className="max-w-sm text-(--muted)">{error}</p>
          <button
            type="button"
            onClick={openDialog}
            className="rounded-full bg-[#dfe8ff] px-5 py-2.5 text-sm font-semibold text-(--night) transition-colors hover:bg-white"
          >
            Choose a repository
          </button>
        </div>
      )}

      <RepositoryDialog ref={dialogRef} repository={repository} />
    </main>
  );
}
