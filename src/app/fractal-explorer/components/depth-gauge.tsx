import { describeScale } from "../lib/scale";
import { MAX_ZOOM } from "../lib/view";
import styles from "../styles.module.css";

const MAX_DEPTH = Math.log10(MAX_ZOOM);

type DepthGaugeProps = {
  zoom: number;
  onZoom: (zoom: number) => void;
};

/** How deep the view is, which can also be dragged. */
export function DepthGauge({ zoom, onZoom }: DepthGaugeProps) {
  const depth = Math.max(0, Math.log10(zoom));
  const exponent = Math.floor(depth);

  return (
    <div
      className={styles.gauge}
      style={{ "--place": depth / MAX_DEPTH } as React.CSSProperties}
    >
      <input
        type="range"
        aria-label="Depth"
        aria-orientation="vertical"
        aria-valuetext={`Zoomed in ${zoom.toPrecision(3)} times`}
        min={0}
        max={MAX_DEPTH}
        step="any"
        // Browsers shorten long numbers, which React takes for an edit.
        value={Number(depth.toFixed(3))}
        onChange={(event) => onZoom(10 ** event.target.valueAsNumber)}
      />
      <div aria-hidden="true" className={styles.depth}>
        <p>
          {zoom < 1000 ? (
            `${zoom < 10 ? zoom.toFixed(1) : Math.round(zoom)}×`
          ) : (
            <>
              {(zoom / 10 ** exponent).toFixed(1)} × 10<sup>{exponent}</sup>
            </>
          )}
        </p>
        <p>
          The whole set is now wider than <em>{describeScale(zoom)}</em>
        </p>
      </div>
    </div>
  );
}
