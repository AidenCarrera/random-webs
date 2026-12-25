import { TalkingButton } from "./talking-button";

type SlipperyButtonProps = {
  onCaught: () => void;
  children: React.ReactNode;
};

const preventDefault = (event: Event) => event.preventDefault();

/** For a button that won't hold still, where touching it has to be enough. */
export function SlipperyButton({ onCaught, children }: SlipperyButtonProps) {
  return (
    <TalkingButton
      onPointerDown={(event) => {
        // The same tap would go on to click whatever takes its place.
        const once = { once: true };
        event.currentTarget.addEventListener("touchend", preventDefault, once);
        onCaught();
      }}
      // From the keyboard, that is.
      onClick={onCaught}
    >
      {children}
    </TalkingButton>
  );
}
