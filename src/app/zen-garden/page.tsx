import localFont from "next/font/local";

import { ZenGarden } from "./components/zen-garden";

const zenAntique = localFont({
  src: "../../../public/fonts/zen-antique-soft-400-latin.woff2",
  variable: "--font-title",
});

const zenMaru = localFont({
  src: [
    {
      path: "../../../public/fonts/zen-maru-gothic-500-latin.woff2",
      weight: "500",
    },
    {
      path: "../../../public/fonts/zen-maru-gothic-700-latin.woff2",
      weight: "700",
    },
  ],
});

export default function ZenGardenPage() {
  return (
    <div className={`${zenMaru.className} ${zenAntique.variable}`}>
      <ZenGarden />
    </div>
  );
}
