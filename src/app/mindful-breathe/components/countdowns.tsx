import { useSecondsSince } from "../hooks/use-seconds-since";

type CountdownProps = { start: number; seconds: number };

export function PhaseCountdown({ start, seconds }: CountdownProps) {
  return Math.max(1, Math.ceil(seconds - useSecondsSince(start)));
}

export function TimeLeft({ start, seconds }: CountdownProps) {
  const left = Math.max(0, seconds - useSecondsSince(start));
  const remainder = String(left % 60).padStart(2, "0");
  return `${Math.floor(left / 60)}:${remainder} left`;
}
