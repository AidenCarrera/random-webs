import { useEffect, useRef, useState } from "react";

export type Picture = {
  kind: "photo" | "video" | "camera";
  element: HTMLImageElement | HTMLVideoElement;
  aspect: number;
  isLive: boolean;
  isMirrored: boolean;
  close: () => void;
};

async function openPhoto(file: File): Promise<Picture> {
  const url = URL.createObjectURL(file);
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
  } finally {
    URL.revokeObjectURL(url);
  }
  return {
    kind: "photo",
    element: image,
    aspect: image.naturalWidth / image.naturalHeight,
    isLive: false,
    isMirrored: false,
    close: () => {},
  };
}

async function playVideo(source: { src: string } | { srcObject: MediaStream }) {
  const video = document.createElement("video");
  Object.assign(video, { muted: true, loop: true, playsInline: true }, source);
  await video.play();
  return { element: video, aspect: video.videoWidth / video.videoHeight };
}

async function openVideo(file: File): Promise<Picture> {
  const src = URL.createObjectURL(file);
  const close = () => URL.revokeObjectURL(src);
  try {
    const video = await playVideo({ src });
    return {
      ...video,
      kind: "video",
      isLive: true,
      isMirrored: false,
      close: () => {
        video.element.pause();
        close();
      },
    };
  } catch (error) {
    close();
    throw error;
  }
}

async function openCamera(): Promise<Picture> {
  const srcObject = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: "user" },
  });
  const close = () => srcObject.getTracks().forEach((track) => track.stop());
  try {
    const video = await playVideo({ srcObject });
    return { ...video, kind: "camera", isLive: true, isMirrored: true, close };
  } catch (error) {
    close();
    throw error;
  }
}

/** The photo, video, or camera on screen, closed when replaced. */
export function usePicture(onError: (message: string) => void) {
  const [picture, setPicture] = useState<Picture | null>(null);
  const latestRequest = useRef(0);

  useEffect(() => () => picture?.close(), [picture]);
  useEffect(
    () => () => {
      latestRequest.current++;
    },
    [],
  );

  const show = async (opening: Promise<Picture>, errorMessage: string) => {
    const request = ++latestRequest.current;
    try {
      const next = await opening;
      if (request === latestRequest.current) setPicture(next);
      else next.close();
    } catch {
      if (request === latestRequest.current) onError(errorMessage);
    }
  };

  return {
    picture,
    openFile: (file: File) =>
      show(
        file.type.startsWith("video/") ? openVideo(file) : openPhoto(file),
        "Can't read that file",
      ),
    openCamera: () => show(openCamera(), "Camera unavailable"),
    close: () => {
      latestRequest.current++;
      setPicture(null);
    },
  };
}
