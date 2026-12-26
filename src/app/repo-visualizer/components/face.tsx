import { getInitials } from "../lib/history";
import type { Runner } from "../lib/runner";

type FaceProps = {
  runner: Runner;
  /** Has to include a size. */
  className: string;
};

/** Someone's picture or initials, next to their name. */
export function Face({ runner: { author, color }, className }: FaceProps) {
  if (author.avatarUrl) {
    return (
      // Already the right size, and from more hosts than next/image allows.
      // oxlint-disable-next-line nextjs/no-img-element
      <img
        src={author.avatarUrl}
        alt=""
        crossOrigin="anonymous"
        referrerPolicy="no-referrer"
        className={`${className} shrink-0 rounded-full object-cover`}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={`${className} grid shrink-0 place-items-center rounded-full text-[0.65rem] font-bold text-(--night)`}
      style={{ backgroundColor: color.getStyle() }}
    >
      {getInitials(author.name)}
    </span>
  );
}
