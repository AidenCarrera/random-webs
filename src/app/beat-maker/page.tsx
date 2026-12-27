import localFont from "next/font/local";

import { Studio } from "./components/studio";

const monaSans = localFont({
  src: "../../../public/fonts/mona-sans-variable-latin.woff2",
  weight: "200 900",
  declarations: [{ prop: "font-stretch", value: "75% 125%" }],
});

export default function BeatMakerPage() {
  return (
    <div className={monaSans.className}>
      <Studio />
    </div>
  );
}
