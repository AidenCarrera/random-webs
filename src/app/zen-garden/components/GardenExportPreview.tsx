import { ExportPreviewModal } from "@/components/ExportPreviewModal";
import type { ZenGardenController } from "../hooks/useZenGarden";

type GardenExportPreviewProps = Pick<
  ZenGardenController,
  "previewFileName" | "previewImage" | "setPreviewImage"
>;

export function GardenExportPreview({
  previewFileName,
  previewImage,
  setPreviewImage,
}: GardenExportPreviewProps) {
  if (!previewImage) return null;

  return (
    <ExportPreviewModal
      description="Download the current zen garden as an image or share it directly."
      fileName={previewFileName}
      imageAlt="Zen garden export preview"
      imageSrc={previewImage}
      onClose={() => setPreviewImage(null)}
      shareHeading="Share with friends"
      title="Zen Garden Snapshot"
    />
  );
}
