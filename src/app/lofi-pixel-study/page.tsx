import { readdirSync } from "node:fs";
import path from "node:path";

import { Study } from "./components/study";

const AUDIO_FILE = /\.(mp3|wav|ogg|m4a)$/i;

/** Reads the folder, so a new file shows up on the site by itself. */
function listAudio(folder: "alarms" | "normalized") {
  const directory = path.join(process.cwd(), "public/lofi-pixel-study", folder);
  return readdirSync(directory)
    .filter((file) => AUDIO_FILE.test(file))
    .map((file) => ({
      name: path.parse(file).name,
      src: `/lofi-pixel-study/${folder}/${encodeURIComponent(file)}`,
    }));
}

export default function LofiPixelStudy() {
  // Track files are named "Artist - Title".
  const tracks = listAudio("normalized").map(({ name, src }) => {
    const [artist, ...title] = name.split(" - ");
    return { artist, title: title.join(" - "), src };
  });

  return <Study tracks={tracks} alarms={listAudio("alarms")} />;
}
