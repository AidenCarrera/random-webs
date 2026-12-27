// Only Chromium has these two.
type ChromiumNavigator = Navigator & {
  deviceMemory?: number;
  connection?: { effectiveType?: string };
};

export const getDeviceMemory = () =>
  (navigator as ChromiumNavigator).deviceMemory;

export const getConnectionType = () =>
  (navigator as ChromiumNavigator).connection?.effectiveType;

export const getCpuName = () =>
  `OloCore Virtual CPU (${navigator.hardwareConcurrency || 8} threads)`;

export const isNarrowScreen = () => matchMedia("(max-width: 640px)").matches;
