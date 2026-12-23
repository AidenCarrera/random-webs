"use client";

import localFont from "next/font/local";
import { useState } from "react";

import { CipherText, type CipherStatus } from "./components/cipher-text";

const martianMono = localFont({
  src: "../../../public/fonts/martian-mono-variable-latin.woff2",
  weight: "100 800",
  declarations: [{ prop: "font-stretch", value: "75% 112.5%" }],
});

const HEADLINES = [
  { text: "ACCESS_GRANTED", color: "text-white" },
  { text: "SYSTEM_SECURE", color: "text-gray-400" },
  { text: "DATA_ENCRYPTED", color: "text-gray-600" },
];

const PANEL_CORNERS = [
  "top-0 left-0 border-t-2 border-l-2",
  "top-0 right-0 border-t-2 border-r-2",
  "bottom-0 left-0 border-b-2 border-l-2",
  "right-0 bottom-0 border-r-2 border-b-2",
];

const STATUS_TEXT: Record<CipherStatus, string> = {
  encrypted: "STATUS: ?????",
  decrypting: "STATUS: IN PROGRESS",
  decrypted: "STATUS: COMPLETE",
};

const PASSAGE = `No one would have believed in the last years of the nineteenth century that this world was being watched keenly and closely by intelligences greater than man's and yet as mortal as his own; that as men busied themselves about their various concerns they were scrutinised and studied, perhaps almost as narrowly as a man with a microscope might scrutinise the transient creatures that swarm and multiply in a drop of water. With infinite complacency men went to and fro over this globe about their little affairs, serene in their assurance of their empire over matter. It is possible that the infusoria under the microscope do the same. No one gave a thought to the older worlds of space as sources of human danger, or thought of them only to dismiss the idea of life upon them as impossible or improbable. It is curious to recall some of the mental habits of those departed days. At most terrestrial men fancied there might be other men upon Mars, perhaps inferior to themselves and ready to welcome a missionary enterprise. Yet across the gulf of space, minds that are to our minds as ours are to those of the beasts that perish, intellects vast and cool and unsympathetic, regarded this earth with envious eyes, and slowly and surely drew their plans against us.`;

export default function EncodedMessage() {
  const [status, setStatus] = useState<CipherStatus>("encrypted");

  return (
    <main
      className={`${martianMono.className} relative flex min-h-dvh flex-col items-center gap-10 bg-[#0e0f11] p-5 pt-14 pb-36 font-stretch-75% text-white sm:gap-12 sm:p-8 sm:pt-16 sm:pb-36`}
    >
      <h1 className="sr-only">Encoded Message</h1>
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[repeating-linear-gradient(0deg,transparent_0_3px,rgba(0,0,0,0.22)_3px_4px)] opacity-60"
      />

      <div className="relative text-center">
        <p className="mb-8 text-sm text-gray-500">
          <span className="pointer-coarse:hidden">HOVER TO DECRYPT</span>
          <span className="hidden pointer-coarse:inline">TAP TO DECRYPT</span>
        </p>
        {HEADLINES.map(({ text, color }) => (
          <CipherText
            key={text}
            text={text}
            className={`text-[2.125rem] leading-[1.2] font-bold tracking-tight sm:text-[3.5rem] md:text-[5.5rem] ${color}`}
          />
        ))}
      </div>

      <section className="relative w-full max-w-4xl rounded-sm border border-gray-800 bg-[#121316]/85 px-5 pt-6 pb-8 shadow-[0_30px_80px_-40px_rgba(0,0,0,0.9)] sm:px-10 sm:pt-8 sm:pb-10">
        {PANEL_CORNERS.map((corner) => (
          <span
            key={corner}
            aria-hidden="true"
            className={`absolute size-4 border-gray-500 ${corner}`}
          />
        ))}
        <h2 className="mb-6 flex items-center gap-3 text-center text-xs tracking-widest text-gray-500 uppercase before:h-px before:flex-1 before:bg-gray-800 after:h-px after:flex-1 after:bg-gray-800">
          Intercepted Transmission // Source: Unknown
        </h2>
        <CipherText
          text={PASSAGE}
          hideSpaces
          onStatusChange={setStatus}
          cipherClassName="text-gray-600"
          className="text-left text-base leading-relaxed font-light text-gray-200 data-revealed:text-justify md:text-lg md:leading-relaxed"
        />
      </section>

      <footer className="fixed inset-x-0 bottom-0 z-10 border-t border-gray-800/80 bg-[#0e0f11]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-center gap-x-12 gap-y-1 px-5 py-4 text-sm sm:justify-between sm:text-lg">
          <div className="text-red-500">
            <CipherText text="PROJECT: THE WAR OF THE WORLDS" />
          </div>
          <div className="text-blue-500">
            <CipherText text={STATUS_TEXT[status]} />
          </div>
        </div>
      </footer>
    </main>
  );
}
