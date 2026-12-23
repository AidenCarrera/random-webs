import { useEffect, useEffectEvent } from "react";

import type { Point } from "../lib/settings";

type PermissionRequest = { requestPermission?: () => Promise<string> };

/** Call from a click. Resolves to whether the device's tilt can be read. */
export async function requestTiltAccess() {
  if (typeof DeviceOrientationEvent === "undefined") return false;
  try {
    // Only Safari asks for permission.
    const { requestPermission } =
      DeviceOrientationEvent as unknown as PermissionRequest;
    return !requestPermission || (await requestPermission()) === "granted";
  } catch {
    return false;
  }
}

const toRadians = (degrees: number) => (degrees * Math.PI) / 180;

/** Reports which way is down on the screen, however the device is held. */
export function useTilt(isOn: boolean, onTilt: (gravity: Point) => void) {
  const handleTilt = useEffectEvent((event: DeviceOrientationEvent) => {
    if (event.beta === null || event.gamma === null) return;

    const beta = toRadians(event.beta);
    const deviceX = Math.cos(beta) * Math.sin(toRadians(event.gamma));
    const deviceY = Math.sin(beta);

    const turn = toRadians(window.screen.orientation?.angle ?? 0);
    onTilt({
      x: deviceX * Math.cos(turn) + deviceY * Math.sin(turn),
      y: deviceY * Math.cos(turn) - deviceX * Math.sin(turn),
    });
  });

  useEffect(() => {
    if (!isOn) return;
    window.addEventListener("deviceorientation", handleTilt);
    return () => window.removeEventListener("deviceorientation", handleTilt);
  }, [isOn]);
}
