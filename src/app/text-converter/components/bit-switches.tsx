import styles from "../styles.module.css";

const BITS = [128, 64, 32, 16, 8, 4, 2, 1];
const MAX_BYTES = 48;

/** Spaces, and bytes that aren't a character by themselves, get a dot. */
const getCharacter = (byte: number) => {
  const character = String.fromCharCode(byte);
  return /[!-~]/.test(character) ? character : "·";
};

type BitSwitchesProps = {
  bytes: number[];
  onChange: (bytes: number[]) => void;
};

/** Every bit as a button, with the character it's part of below. */
export function BitSwitches({ bytes, onChange }: BitSwitchesProps) {
  return (
    <div className={styles.bytes}>
      {bytes.slice(0, MAX_BYTES).map((byte, index) => (
        <div key={index} role="group" aria-label={getCharacter(byte)}>
          {BITS.map((bit, bitIndex) => (
            <button
              key={bit}
              type="button"
              // Hundreds of stops on the way through. Typing does the same.
              tabIndex={-1}
              aria-label={`Bit ${bitIndex + 1}`}
              aria-pressed={(byte & bit) > 0}
              onClick={() => onChange(bytes.with(index, byte ^ bit))}
            >
              {byte & bit ? 1 : 0}
            </button>
          ))}
          <span aria-hidden="true">{getCharacter(byte)}</span>
        </div>
      ))}
      {bytes.length > MAX_BYTES && (
        <p>and {bytes.length - MAX_BYTES} more bytes</p>
      )}
    </div>
  );
}
