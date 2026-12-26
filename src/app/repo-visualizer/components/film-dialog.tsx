import { Download, X } from "lucide-react";
import { useEffect, useRef } from "react";

import { downloadBlob } from "@/lib/canvasExport";
import { isTouchDevice } from "@/lib/touch";

type FilmDialogProps = {
  film: { blob: Blob; url: string };
  /** Without an extension. */
  fileName: string;
  onClose: () => void;
};

export function FilmDialog({
  film: { blob, url },
  fileName,
  onClose,
}: FilmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => dialogRef.current!.showModal(), []);

  const save = async () => {
    const fullName = `${fileName}.${blob.type.split("/")[1]}`;
    const files = [new File([blob], fullName, { type: blob.type })];
    // The share sheet is the only way into a phone's photo library.
    if (isTouchDevice() && navigator.canShare?.({ files })) {
      try {
        await navigator.share({ files });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
      }
    }
    downloadBlob(blob, fullName);
  };

  return (
    <dialog
      ref={dialogRef}
      aria-label="Your film"
      onClose={onClose}
      className="m-auto w-fit max-w-[calc(100vw-1.5rem)] rounded-3xl border border-white/10 bg-(--night) p-4 text-(--bright) backdrop:bg-black/70 backdrop:backdrop-blur-sm"
    >
      <video
        src={url}
        autoPlay
        loop
        muted
        playsInline
        controls
        className="max-h-[70dvh] max-w-full rounded-2xl"
      />
      <div className="mt-4 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => void save()}
          className="flex items-center gap-2 rounded-full bg-[#dfe8ff] px-5 py-2.5 text-sm font-semibold text-(--night) transition-colors hover:bg-white"
        >
          <Download aria-hidden="true" className="size-4" />
          Save film
        </button>
        <button
          type="button"
          aria-label="Close"
          onClick={() => dialogRef.current!.close()}
          className="grid size-10 place-items-center rounded-full text-(--muted) transition-colors hover:text-white"
        >
          <X aria-hidden="true" className="size-5" />
        </button>
      </div>
    </dialog>
  );
}
