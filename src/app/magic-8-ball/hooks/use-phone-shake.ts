import { useEffect, useEffectEvent } from "react";

/** In m/s², which takes a real shake to reach. */
const HARD = 15;
const PAUSE_MS = 1200;

type PermissionRequest = { requestPermission?: () => Promise<string> };

/** Call from a click. Resolves to whether the phone's motion can be read. */
export async function requestMotionAccess() {
  if (typeof DeviceMotionEvent === "undefined") return false;
  try {
    // Only Safari asks for permission.
    const { requestPermission } =
      DeviceMotionEvent as unknown as PermissionRequest;
    return !requestPermission || (await requestPermission()) === "granted";
  } catch {
    return false;
  }
}

export function usePhoneShake(isOn: boolean, onShake: () => void) {
  const handleShake = useEffectEvent(onShake);

  useEffect(() => {
    if (!isOn) return;
    let readyAt = 0;
    const measure = ({ acceleration, timeStamp }: DeviceMotionEvent) => {
      const { x, y, z } = acceleration ?? {};
      if (Math.hypot(x ?? 0, y ?? 0, z ?? 0) < HARD) return;
      if (timeStamp < readyAt) return;
      readyAt = timeStamp + PAUSE_MS;
      handleShake();
    };
    window.addEventListener("devicemotion", measure);
    return () => window.removeEventListener("devicemotion", measure);
  }, [isOn]);
}
