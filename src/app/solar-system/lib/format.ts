import { toDate } from "./orbit";

const YEAR = 365.256;

const dateFormat = new Intl.DateTimeFormat("en", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

const count = (value: number, unit: string) => {
  const text =
    value < 10
      ? value.toLocaleString("en", { maximumSignificantDigits: 2 })
      : Math.round(value).toLocaleString("en");
  return `${text} ${unit}${text === "1" ? "" : "s"}`;
};

export const formatDate = (days: number) => dateFormat.format(toDate(days));

export const formatDays = (days: number) =>
  days < 1000 ? count(days, "day") : count(days / YEAR, "year");

/** How much time goes by, from days per second. */
export function formatPace(pace: number) {
  const days = Math.abs(pace);
  if (days === 0) return "Paused";
  const amount =
    days < 1
      ? count(days * 24, "hour")
      : days < 730
        ? count(days, "day")
        : count(days / YEAR, "year");
  return `${amount} a second${pace < 0 ? ", backward" : ""}`;
}

/** Three digits are plenty for anything that's shown. */
export const formatNumber = (value: number) =>
  value.toLocaleString("en", { maximumSignificantDigits: 3 });

export const formatSuns = (value: number) =>
  value === 0 ? "None" : count(value, "Sun");

/** How much light reaches a planet, next to what reaches Earth. */
export function formatLight(share: number) {
  if (share === 0) return "None";
  if (share < 0.0001) return "Almost none";
  if (share < 2) return `${Number((share * 100).toPrecision(2))}% of Earth's`;
  return `${Number(share.toPrecision(2)).toLocaleString("en")}× Earth's`;
}
