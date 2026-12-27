import Image from "next/image";

import {
  ROOM_HEIGHT,
  ROOM_WIDTH,
  ROOMS,
  WEATHERS,
  type Room,
} from "../lib/rooms";
import type { Settings } from "../lib/settings";
import styles from "../styles.module.css";
import { Options } from "./options";

const ON_OFF = ["on", "off"] as const;
const toOnOff = (isOn: boolean) => (isOn ? "on" : "off");

type RoomPanelProps = {
  settings: Settings;
  onChange: (change: Partial<Settings>) => void;
  areLampsOn: boolean;
  onLampsChange: (areOn: boolean) => void;
  onPreview: (room: Room | null) => void;
  onPick: (room: Room) => void;
};

export function RoomPanel({
  settings: { roomId, weather, hasScanlines },
  onChange,
  areLampsOn,
  onLampsChange,
  onPreview,
  onPick,
}: RoomPanelProps) {
  return (
    <>
      <div className={styles.rooms} onPointerLeave={() => onPreview(null)}>
        {ROOMS.map((room) => (
          <button
            key={room.id}
            type="button"
            aria-pressed={room.id === roomId}
            onClick={() => onPick(room)}
            onPointerEnter={({ pointerType }) => {
              if (pointerType === "mouse") onPreview(room);
            }}
          >
            <span>
              {["view", "room"].map((layer) => (
                <Image
                  key={layer}
                  unoptimized
                  src={`/lofi-pixel-study/rooms/${room.id}-${layer}.webp`}
                  alt=""
                  width={ROOM_WIDTH}
                  height={ROOM_HEIGHT}
                />
              ))}
            </span>
            {room.name}
          </button>
        ))}
      </div>

      <div className={styles.options}>
        <Options
          label="Weather"
          options={WEATHERS}
          value={weather}
          onChange={(next) => onChange({ weather: next })}
        />
        <Options
          label="Lamps"
          options={ON_OFF}
          value={toOnOff(areLampsOn)}
          onChange={(next) => onLampsChange(next === "on")}
        />
        <Options
          label="Scanlines"
          options={ON_OFF}
          value={toOnOff(hasScanlines)}
          onChange={(next) => onChange({ hasScanlines: next === "on" })}
        />
      </div>
    </>
  );
}
