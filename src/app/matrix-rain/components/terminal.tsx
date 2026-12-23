import { SOURCE_CODE } from "../data/source-code";

type TerminalProps = {
  typedCount: number;
  isPlaying: boolean;
  onTogglePlaying: () => void;
  onReset: () => void;
};

const BUTTON =
  "cursor-pointer rounded border border-current px-3 py-1 transition-colors hover:bg-[#0f0] hover:text-black";

export function Terminal({
  typedCount,
  isPlaying,
  onTogglePlaying,
  onReset,
}: TerminalProps) {
  const isGranted = typedCount === SOURCE_CODE.length;
  const progress = Math.round((typedCount / SOURCE_CODE.length) * 100);

  return (
    <section
      aria-label="Terminal"
      className="relative flex h-[min(74dvh,43rem)] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-[#0f0]/30 bg-[#010a04]/95 text-[13px] text-[#0f0] shadow-[0_0_50px_rgba(0,255,0,0.18)] sm:text-sm"
    >
      <header className="flex items-center gap-4 border-b border-[#0f0]/20 bg-[#0f0]/6 px-4 py-2.5">
        <span aria-hidden="true" className="flex gap-2">
          <span className="size-3 rounded-full bg-[#ff5f57]" />
          <span className="size-3 rounded-full bg-[#febc2e]" />
          <span className="size-3 rounded-full bg-[#28c840]" />
        </span>
        <span className="mr-auto text-[#e6ffee]">bypass_compiler.sh</span>
        <button type="button" onClick={onTogglePlaying} className={BUTTON}>
          {isPlaying ? "Freeze" : "Resume"}
        </button>
      </header>

      {/* Reversed, so the browser keeps the newest line in view by itself. */}
      <div className="flex min-h-0 flex-1 [scrollbar-width:none] flex-col-reverse overflow-y-auto px-5 py-4 [&::-webkit-scrollbar]:hidden">
        <div className="mb-auto leading-relaxed">
          <p className="opacity-60">
            SECURE LINK ROOT AUTHENTICATED...
            <br />
            LOAD TARGET SPEC: src/app/matrix-rain/page.tsx
            <br />
            [WARN] npm audit fix --force attempted.
            <br />
            [NOTE] MOBILE PATCH APPLIED. Text displays. Layout is cooked.
          </p>
          <p className="my-3 text-[#e6ffee]">
            [INFO] SMASH KEYS OR TAP THE SCREEN TO DECOMPILE...
          </p>
          <pre className="font-[inherit] wrap-break-word whitespace-pre-wrap">
            {SOURCE_CODE.slice(0, typedCount)}
            <span className="ml-0.5 inline-block h-4 w-2 animate-pulse bg-current align-middle" />
          </pre>
        </div>
      </div>

      <footer className="flex justify-between px-5 pb-3 text-xs opacity-60">
        <span>PROGRESS: {progress}%</span>
        <span className="max-sm:hidden">PORT: 127.0.0.1</span>
      </footer>

      {isGranted && (
        <div
          role="status"
          className="absolute inset-x-0 top-12 bottom-0 flex animate-fade-in flex-col items-center justify-center gap-4 bg-[#010a04]/95 p-6 text-center"
        >
          <h2 className="text-3xl font-bold tracking-wide text-[#e6ffee] [text-shadow:0_0_24px_#0f0] sm:text-4xl">
            ACCESS GRANTED
          </h2>
          <p className="max-w-sm">
            Mainframe override completes successfully. Security logs cleared.
          </p>
          <button type="button" onClick={onReset} className={`${BUTTON} mt-3`}>
            Reset Mainframe
          </button>
        </div>
      )}
    </section>
  );
}
