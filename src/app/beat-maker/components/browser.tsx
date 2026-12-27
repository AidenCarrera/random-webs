import {
  Mic,
  Play,
  Plus,
  Replace,
  Search,
  Square,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useDeferredValue, useRef, useState } from "react";

import { useLibrary } from "../hooks/use-library.ts";
import { useMicrophone } from "../hooks/use-microphone.ts";
import { useStudio } from "../hooks/use-studio.tsx";
import {
  CATEGORIES,
  SOUND_TYPE,
  type Category,
  type Sound,
} from "../lib/sounds.ts";
import { trimRecording } from "../lib/uploads.ts";
import styles from "./browser.module.css";

type Shelf = Category | "yours";

type BrowserProps = { onClose: () => void };

/** Every sound there is. Tap one to hear it, or to hear it in the beat. */
export function Browser({ onClose }: BrowserProps) {
  const studio = useStudio();
  const { beat, browsing, isPlaying, player, setBrowsing, track, yours } =
    studio;
  const { setNotice } = studio;
  const { sounds, swap, add, upload, change, remove } = useLibrary();
  const [shelf, setShelf] = useState<Shelf>("kick");
  const [query, setQuery] = useState("");
  const search = useDeferredValue(query.trim().toLowerCase());
  const fileRef = useRef<HTMLInputElement>(null);

  const keep = async (files: File[]) => {
    const added = await upload(files);
    if (added.length > 0) setShelf("yours");
  };
  const microphone = useMicrophone({
    onRecord: (recording) =>
      trimRecording(recording, player.decode).then(
        (file) => keep([file]),
        () => setNotice("That recording was silent. Try again, a bit louder."),
      ),
    onError: setNotice,
  });

  const isSwapping = browsing === "swap" && track !== undefined;
  // Follows the track whose sound is being swapped.
  const [seen, setSeen] = useState("");
  const current = isSwapping ? track.id : "";
  if (current !== seen) {
    setSeen(current);
    if (isSwapping) setShelf(studio.getSoundOf(track).category);
  }

  const shown = sounds.filter((sound) =>
    search
      ? `${sound.name} ${CATEGORIES[sound.category]}`
          .toLowerCase()
          .includes(search)
      : shelf === "yours"
        ? sound.isYours
        : sound.category === shelf,
  );
  const shelves = [["yours", "Yours"], ...Object.entries(CATEGORIES)] as [
    Shelf,
    string,
  ][];

  const pick = (sound: Sound) => {
    if (isSwapping) swap(track, sound);
    // While the beat plays, the swap can be heard in there.
    if (!isSwapping || !isPlaying) void player.preview(sound.id);
  };

  return (
    <section aria-label="Sounds" className={styles.browser}>
      <header className={styles.top}>
        <h2>{isSwapping ? `Swap ${track.name}` : "Sounds"}</h2>
        {isSwapping && (
          <button
            type="button"
            className={styles.done}
            onClick={() => setBrowsing("add")}
          >
            Done
          </button>
        )}
        <button type="button" aria-label="Close sounds" onClick={onClose}>
          <X aria-hidden="true" />
        </button>
      </header>
      <label className={styles.search}>
        <Search aria-hidden="true" />
        <input
          type="search"
          aria-label="Search sounds"
          placeholder={`Search ${sounds.length} sounds`}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </label>
      <div role="group" aria-label="Kinds" className={styles.shelves}>
        {shelves.map(([id, name]) => (
          <button
            key={id}
            type="button"
            aria-pressed={!search && id === shelf}
            onClick={() => {
              setShelf(id);
              setQuery("");
            }}
          >
            {name}
          </button>
        ))}
      </div>

      <ul className={styles.list}>
        {shown.map((sound) => {
          const users = beat.tracks.filter((it) => it.sound === sound.id);
          const own = yours.find(({ id }) => id === sound.id);
          return (
            <li
              key={sound.id}
              draggable
              data-used={(isSwapping && track.sound === sound.id) || undefined}
              onDragStart={(event) => {
                event.dataTransfer.setData(SOUND_TYPE, sound.id);
                event.dataTransfer.effectAllowed = "copy";
              }}
            >
              <button
                type="button"
                className={styles.sound}
                onClick={() => pick(sound)}
              >
                {isSwapping ? (
                  <Replace aria-hidden="true" />
                ) : (
                  <Play aria-hidden="true" />
                )}
                <span>{sound.name}</span>
                {users.map(({ id, color }) => (
                  <i key={id} style={{ background: color }} />
                ))}
              </button>
              {own && (
                <>
                  <select
                    aria-label={`Kind of sound ${own.name} is`}
                    value={own.category}
                    onChange={(event) =>
                      change(own, { category: event.target.value as Category })
                    }
                  >
                    {Object.entries(CATEGORIES).map(([id, name]) => (
                      <option key={id} value={id}>
                        {name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    aria-label={`Delete ${own.name}`}
                    title={
                      users.length > 0
                        ? "In use in this beat"
                        : "Delete from this browser"
                    }
                    disabled={users.length > 0}
                    onClick={() => void remove(own)}
                  >
                    <Trash2 aria-hidden="true" />
                  </button>
                </>
              )}
              <button
                type="button"
                title="Add as a new track"
                aria-label={`Add ${sound.name}`}
                onClick={() => {
                  add(sound);
                  void player.preview(sound.id);
                }}
              >
                <Plus aria-hidden="true" />
              </button>
            </li>
          );
        })}
        {shown.length === 0 && (
          <li className={styles.empty}>
            {search
              ? "Nothing by that name."
              : "Drop sound files anywhere, or pick some below. They stay in this browser."}
          </li>
        )}
      </ul>

      <div className={styles.upload}>
        <button type="button" onClick={() => fileRef.current?.click()}>
          <Upload aria-hidden="true" />
          Add your own sounds
        </button>
        {"mediaDevices" in navigator && (
          <button
            type="button"
            title="Record a sound with the microphone"
            aria-label={
              microphone.isRecording
                ? "Stop the microphone"
                : "Record with the microphone"
            }
            aria-pressed={microphone.isRecording}
            onClick={microphone.toggle}
          >
            {microphone.isRecording ? (
              <Square aria-hidden="true" />
            ) : (
              <Mic aria-hidden="true" />
            )}
          </button>
        )}
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="audio/*,.wav,.aif,.aiff,.flac"
        multiple
        hidden
        aria-label="Sound files"
        onChange={async (event) => {
          const files = [...(event.target.files ?? [])];
          event.target.value = "";
          if (files.length > 0) await keep(files);
        }}
      />
    </section>
  );
}
