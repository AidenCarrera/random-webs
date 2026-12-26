import styles from "../styles.module.css";

/** Where a card lay in the fan, so it can fly to its place from there. */
export type Pick = {
  index: number;
  x: number;
  y: number;
  width: number;
  angle: number;
};

type FanProps = {
  count: number;
  picks: Pick[];
  isDisabled: boolean;
  onPick: (pick: Pick) => void;
};

export function Fan({ count, picks, isDisabled, onPick }: FanProps) {
  return (
    <div
      role="group"
      aria-label="The deck"
      inert={isDisabled}
      className={styles.fan}
    >
      {Array.from({ length: count }, (_, index) => (
        <button
          key={index}
          type="button"
          aria-label={`Card ${index + 1}`}
          disabled={picks.some((pick) => pick.index === index)}
          style={
            {
              "--from-middle": index - (count - 1) / 2,
            } as React.CSSProperties
          }
          onClick={({ currentTarget }) => {
            const box = currentTarget.getBoundingClientRect();
            onPick({
              index,
              x: box.x + box.width / 2,
              y: box.y + box.height / 2,
              width: currentTarget.offsetWidth,
              angle: parseFloat(getComputedStyle(currentTarget).rotate),
            });
          }}
        />
      ))}
    </div>
  );
}
