import type { Track } from "../lib/beat.ts";
import { addTrack, changeTrack, createId, MAX_TRACKS } from "../lib/edits.ts";
import { BUILT_IN, isPitched, type Sound } from "../lib/sounds.ts";
import { loadAll, remove, save, type StoredSound } from "../lib/store.ts";
import { createTrack, getNextColor } from "../lib/tracks.ts";
import { importSound } from "../lib/uploads.ts";
import { useStudio } from "./use-studio.tsx";

/** Everything there is to do with sounds, built in or brought along. */
export function useLibrary() {
  const studio = useStudio();
  const { beat, edit, player, setNotice, yours, setYours } = studio;
  const sounds: Sound[] = [...yours, ...BUILT_IN];

  const swap = (track: Track, sound: Sound) => {
    const wasPitched = isPitched(studio.getSoundOf(track));
    // Trims, chops, and gates only made sense for the old sound.
    const fresh = { start: 0, end: 1, chops: [] };
    const { isGated, isMono, glide } = createTrack(sound, "", "");
    edit((old) =>
      changeTrack(old, track.id, {
        ...fresh,
        sound: sound.id,
        ...(track.chops.length > 0 && { isGated }),
        ...(wasPitched !== isPitched(sound) && { isGated, isMono, glide }),
      }),
    );
  };

  const add = (sound: Sound) => {
    if (beat.tracks.length >= MAX_TRACKS) {
      setNotice(`A beat has room for ${MAX_TRACKS} tracks.`);
      return;
    }
    const id = createId();
    edit((old) =>
      addTrack(old, createTrack(sound, id, getNextColor(old.tracks))),
    );
    studio.selectTrack(id);
  };

  return {
    sounds,
    swap,
    add,

    /** Steps through the sounds of the same kind. */
    swapBy(track: Track, step: number) {
      const current = studio.getSoundOf(track);
      const alike = sounds.filter(
        ({ category }) => category === current.category,
      );
      const index = alike.findIndex(({ id }) => id === current.id);
      const next = alike.at((index + step) % alike.length);
      if (next) swap(track, next);
    },

    /** Keeps sound files in the browser. Returns the ones that worked. */
    async upload(files: Iterable<File>) {
      const added: StoredSound[] = [];
      const problems: string[] = [];
      for (const file of files) {
        try {
          const sound = await importSound(file, player.decode);
          player.addFile(sound.id, sound.file);
          added.push(sound);
        } catch (error) {
          problems.push((error as Error).message);
        }
      }
      setYours((old) => [...added, ...old]);
      setNotice(
        problems[0] ??
          (added.length === 1
            ? `${added[0].name} is ready to use.`
            : `${added.length} sounds are ready to use.`),
      );
      return added;
    },

    change(sound: StoredSound, changes: Partial<Sound>) {
      const changed = { ...sound, ...changes };
      setYours((old) => old.map((it) => (it.id === sound.id ? changed : it)));
      void save("sounds", changed);
    },

    async remove(sound: StoredSound) {
      const beats = await loadAll("beats");
      const user = beats.find(({ beat: other }) =>
        other.tracks.some((track) => track.sound === sound.id),
      );
      if (user) {
        setNotice(`${sound.name} is still used in ${user.beat.name}.`);
        return;
      }
      setYours((old) => old.filter(({ id }) => id !== sound.id));
      await remove("sounds", sound.id);
    },
  };
}
