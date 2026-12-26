import { STARS, type StarName } from "../lib/stars";

/** A star the size of a button. */
export function StarBall({ star }: { star: StarName }) {
  const [dark, middle, light] = STARS[star].colors;
  const background =
    star === "hole"
      ? `radial-gradient(#000 44%, ${light} 48%, ${middle} 54%, transparent 72%)`
      : `radial-gradient(${light}, ${middle} 48%, ${dark} 72%)`;
  return (
    <span
      className="size-8 rounded-full"
      style={{ background, boxShadow: `0 0 1rem ${middle}80` }}
    />
  );
}
