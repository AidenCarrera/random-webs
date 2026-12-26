import styles from "../styles.module.css";

/** Each letter is 70 tall, and starts this far from the left. */
const WORDS = [
  {
    width: 308,
    letters: [
      [0, "M0 0H52L46 15H33.5V70H18.5V15H0Z"],
      [59, "M0 0H17L27 24L37 0H54L34.5 42V70H19.5V42Z"],
      [120, "M0 0H40L50 10V36L40 46H15V70H0ZM15 14V32H35V14Z"],
      // The I is the text cursor.
      [177, "M0 0H15V70H0Z"],
      [199, "M0 0H15L37 40V0H52V70H37L15 30V70H0Z"],
      [258, "M10 0H50L44 15H15V55H35V43H25V30H50V60L40 70H10L0 60V10Z"],
    ],
  },
  {
    width: 279,
    letters: [
      [0, "M0 0H40L50 10V34L42 43L51 70H35L27 46H15V70H0ZM15 14V32H35V14Z"],
      [58, "M18 0H36L54 70H38.5L35.5 57H18.5L15.5 70H0ZM27 20L21.7 43H32.3Z"],
      [119, "M10 0H48L42 15H15V55H48L42 70H10L0 60V10Z"],
      [174, "M0 0H47L41 15H15V28H38L33 42H15V55H47L41 70H0Z"],
      [228, "M0 0H40L50 10V34L42 43L51 70H35L27 46H15V70H0ZM15 14V32H35V14Z"],
    ],
  },
] as const;

export function Logo() {
  return (
    <h1 aria-label="Typing Racer" className={styles.logo}>
      {WORDS.map(({ width, letters }) => (
        <svg
          key={width}
          aria-hidden="true"
          viewBox={`0 0 ${width + 15} 70`}
          fillRule="evenodd"
        >
          <g transform="translate(15) skewX(-12)">
            {letters.map(([x, path]) => (
              <path key={x} transform={`translate(${x})`} d={path} />
            ))}
          </g>
        </svg>
      ))}
    </h1>
  );
}
