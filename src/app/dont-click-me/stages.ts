import { BehindGlass } from "./components/tricks/behind-glass";
import { Decoys } from "./components/tricks/decoys";
import { HeldDown } from "./components/tricks/held-down";
import { InTheDark } from "./components/tricks/in-the-dark";
import { Peekaboo } from "./components/tricks/peekaboo";
import { ReversePsychology } from "./components/tricks/reverse-psychology";
import { Runaway } from "./components/tricks/runaway";
import { SittingStill } from "./components/tricks/sitting-still";
import { SomewhereElse } from "./components/tricks/somewhere-else";
import { Thrown } from "./components/tricks/thrown";
import { Tiny } from "./components/tricks/tiny";

export type TrickProps = {
  says: string;
  /** Beaten, on to the next trick. */
  onCaught: () => void;
  /** Fell for it. */
  onFooled: () => void;
};

type Stage = {
  /** The first thing on the button. */
  says: string;
  Trick: (props: TrickProps) => React.ReactNode;
};

/** What the button tries, one click after another. */
export const STAGES: Stage[] = [
  { says: "Don't click me", Trick: SittingStill },
  { says: "I said don't", Trick: SittingStill },
  { says: "Stop that", Trick: SomewhereElse },
  { says: "This is your last warning", Trick: SomewhereElse },
  { says: "Get away from me", Trick: Runaway },
  { says: "You can't see me", Trick: InTheDark },
  { says: "Don't click me", Trick: Decoys },
  { says: "I'm not here", Trick: Tiny },
  { says: "Whee", Trick: Thrown },
  { says: "Do not tap on the glass", Trick: BehindGlass },
  { says: "Fine. Click me", Trick: ReversePsychology },
  { says: "Nobody home", Trick: Peekaboo },
  { says: "Don't you dare hold me down", Trick: HeldDown },
];
