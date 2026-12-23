import { useCallback, useState } from "react";

import { createExportCanvas, createFileName } from "../lib/pixel-export";
import type { ExportPreview, PixelGrid } from "../types";

export function usePixelExport(grid: PixelGrid, size: number) {
  const [isSaving, setIsSaving] = useState(false);
  const [preview, setPreview] = useState<ExportPreview | null>(null);

  const openPreview = useCallback(() => {
    setIsSaving(true);

    try {
      const canvas = createExportCanvas(grid, size);
      if (!canvas) {
        return;
      }

      setPreview({
        fileName: createFileName(size),
        imageSrc: canvas.toDataURL("image/png"),
      });
    } finally {
      setIsSaving(false);
    }
  }, [grid, size]);

  const closePreview = useCallback(() => setPreview(null), []);

  return { closePreview, isSaving, openPreview, preview };
}
