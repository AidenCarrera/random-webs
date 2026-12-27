import { useEffect, useState } from "react";

/** Whole seconds since a `performance.now()` time. */
export function useSecondsSince(start: number) {
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    const interval = setInterval(
      () => setSeconds(Math.floor((performance.now() - start) / 1000)),
      100,
    );
    return () => clearInterval(interval);
  }, [start]);

  return seconds;
}
