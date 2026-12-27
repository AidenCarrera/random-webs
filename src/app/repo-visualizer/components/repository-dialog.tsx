import { ArrowRight, Check, Copy, FileUp, X } from "lucide-react";
import { useState, type RefObject } from "react";

import type { Repository } from "../hooks/use-repository";
import { LOG_COMMAND } from "../lib/git-log";

const SUGGESTIONS = {
  Excalidraw: "excalidraw/excalidraw",
  "Windows Calculator": "microsoft/calculator",
  FizzBuzz: "EnterpriseQualityCoding/FizzBuzzEnterpriseEdition",
};
const COPIED_MS = 1600;
// Smaller text makes iPhones zoom into the field.
const FIELD =
  "w-full rounded-xl border border-white/12 bg-white/5 px-4 text-base outline-none transition-colors placeholder:text-(--muted)/60 focus:border-[#8fb2ff]";

type RepositoryDialogProps = {
  ref: RefObject<HTMLDialogElement | null>;
  repository: Repository;
};

export function RepositoryDialog({ ref, repository }: RepositoryDialogProps) {
  const { error, openDemo, openLog, openRepository } = repository;
  const [name, setName] = useState("");
  const [isCopied, setIsCopied] = useState(false);
  const close = () => ref.current?.close();

  /** Makes way for the loading screen, and only comes back if it fails. */
  const waitFor = async (job: Promise<boolean>) => {
    close();
    if (!(await job)) ref.current?.showModal();
  };
  const open = (text: string) => {
    setName(text);
    void waitFor(openRepository(text));
  };

  const copyCommand = async () => {
    try {
      await navigator.clipboard.writeText(LOG_COMMAND);
      setIsCopied(true);
      window.setTimeout(() => setIsCopied(false), COPIED_MS);
    } catch {
      // Not allowed here, but the text can still be selected.
    }
  };

  return (
    <dialog
      ref={ref}
      aria-labelledby="repository-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
      className="m-auto w-[min(30rem,calc(100vw-1.5rem))] rounded-3xl border border-white/10 bg-(--night) text-(--bright) transition-[opacity,scale] duration-300 backdrop:bg-[#04060b]/70 backdrop:backdrop-blur-sm starting:open:scale-95 starting:open:opacity-0"
    >
      <div className="p-6 sm:p-8">
        <div className="flex items-start justify-between">
          <h2
            id="repository-title"
            className="text-2xl font-bold tracking-tight font-stretch-expanded"
          >
            Grow your repo
          </h2>
          <button
            type="button"
            aria-label="Close"
            onClick={close}
            className="-mt-1 -mr-2 grid size-10 place-items-center rounded-full text-(--muted) transition-colors hover:text-white"
          >
            <X aria-hidden="true" className="size-5" />
          </button>
        </div>

        <form
          className="mt-5"
          onSubmit={(event) => {
            event.preventDefault();
            open(name);
          }}
        >
          <div className="relative">
            <input
              aria-label="GitHub repository"
              placeholder="owner/name or a GitHub link"
              value={name}
              onChange={(event) => setName(event.target.value)}
              autoCapitalize="none"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              required
              className={`${FIELD} h-13 pr-14`}
            />
            <button
              type="submit"
              aria-label="Load repository"
              className="absolute inset-y-1.5 right-1.5 grid w-10 place-items-center rounded-lg bg-[#dfe8ff] text-(--night) transition-colors hover:bg-white"
            >
              <ArrowRight aria-hidden="true" className="size-5" />
            </button>
          </div>
          {error && (
            <p role="alert" className="mt-3 text-sm text-(--alarm)">
              {error}
            </p>
          )}
          <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-(--muted)">
            Try
            {Object.entries(SUGGESTIONS).map(([label, suggestion]) => (
              <button
                key={suggestion}
                title={suggestion}
                type="button"
                onClick={() => open(suggestion)}
                className="text-(--pale) underline decoration-white/25 underline-offset-4 transition-colors hover:text-white hover:decoration-white"
              >
                {label}
              </button>
            ))}
          </p>
        </form>

        <section className="mt-7 border-t border-white/10 pt-6">
          <h3 className="font-semibold">Private, or every single commit</h3>
          <p className="mt-1 text-sm leading-relaxed text-(--muted)">
            Run this in your repo, then drop the file here. Its name becomes the
            title, and it never leaves your browser.
          </p>
          <button
            type="button"
            onClick={() => void copyCommand()}
            className="mt-3 flex w-full items-center gap-3 rounded-xl bg-black/40 px-4 py-3 text-left font-mono text-xs leading-relaxed text-(--pale) transition-colors hover:bg-black/60"
          >
            <code className="min-w-0 flex-1 select-text">{LOG_COMMAND}</code>
            {isCopied ? (
              <Check aria-label="Copied" className="size-4 shrink-0" />
            ) : (
              <Copy aria-label="Copy" className="size-4 shrink-0" />
            )}
          </button>
          <div className="mt-4 flex items-center justify-between text-sm">
            <label className="flex cursor-pointer items-center gap-2 font-medium text-(--pale) transition-colors hover:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-4">
              <FileUp aria-hidden="true" className="size-4" />
              Choose a log
              <input
                type="file"
                accept=".txt,.log,text/plain"
                className="sr-only"
                onChange={async ({ target }) => {
                  const [file] = target.files ?? [];
                  target.value = "";
                  if (file && (await openLog(file))) close();
                }}
              />
            </label>
            <button
              type="button"
              onClick={() => void waitFor(openDemo())}
              className="text-(--muted) transition-colors hover:text-white"
            >
              Back to the demo
            </button>
          </div>
        </section>
      </div>
    </dialog>
  );
}
