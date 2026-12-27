import { LockKeyhole } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import type { WebsiteEntry } from "@/lib/websites";

const CARD =
  "relative isolate flex min-h-36 flex-col overflow-hidden rounded-2xl bg-[#0b0b0d] p-4 sm:min-h-44 sm:p-6";

type WebsiteCardProps = {
  website: Pick<WebsiteEntry, "path" | "title" | "blurb" | "colors">;
  number: number;
  isDiscovered: boolean;
};

export function WebsiteCard({
  website: { path, title, blurb, colors },
  number,
  isDiscovered,
}: WebsiteCardProps) {
  const router = useRouter();
  const label = String(number).padStart(2, "0");

  if (!isDiscovered) {
    // Every locked card looks the same, so none gives its website away. The
    // question marks are drawn by CSS to keep them out of the page text.
    return (
      <div
        role="img"
        aria-label={`Website ${label}, not discovered yet`}
        className={`${CARD} font-mono`}
      >
        <span className="flex items-center justify-between text-[0.6875rem] tracking-[0.12em] text-white/35">
          {label}
          <LockKeyhole className="size-3.5" />
        </span>
        <span className="mt-3 font-bold tracking-[0.12em] text-white/50 before:content-['?????_????'] sm:mt-4 sm:text-xl" />
        <span className="mt-1.5 text-[0.8125rem] text-white/20 before:content-['????_??_?????'] sm:mt-2 sm:text-sm" />
      </div>
    );
  }

  return (
    <Link
      href={path}
      // Prefetching every card in view would download most of the collection.
      prefetch={false}
      onPointerEnter={() => router.prefetch(path)}
      aria-label={title}
      className={`${CARD} group transition-[scale] duration-300 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-white active:scale-98`}
    >
      <span
        aria-hidden="true"
        className="absolute inset-0 -z-10 mask-b-from-0% opacity-35 transition-opacity duration-500 group-hover:opacity-50"
        style={{ backgroundImage: `linear-gradient(90deg, ${colors.join()})` }}
      />
      <span
        aria-hidden="true"
        className="font-mono text-[0.6875rem] tracking-[0.12em] text-white/75"
      >
        {label}
      </span>
      <h2 className="mt-3 text-[0.9375rem] leading-tight font-black tracking-[0.05em] uppercase sm:mt-4 sm:text-xl">
        {title}
      </h2>
      <p className="mt-1.5 text-[0.8125rem] leading-snug text-white/75 sm:mt-2 sm:text-sm">
        {blurb}
      </p>
    </Link>
  );
}
