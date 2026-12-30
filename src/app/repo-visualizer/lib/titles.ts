import type { Size } from "./camera-rig";
import { CHANGE_COLORS } from "./effects";
import type { History } from "./history";
import { getPulse, type Pulse } from "./pulse";
import type { Show } from "./show";
import { formatLines } from "./statistics";

const TEXT = "#f4f7ff";
const QUIET = "#93a2c2";

export const TITLE_SPACE = { top: 60, right: 56, bottom: 190, left: 56 };

const formatMonth = (date: string) =>
  new Date(date).toLocaleDateString("en", { month: "short", year: "numeric" });

const count = (amount: number, one: string, many: string) =>
  `${amount.toLocaleString("en")} ${amount === 1 ? one : many}`;

const describe = ({ history, summary }: Show) => {
  const { cursor, files, people, lines } = summary;
  return [
    count(cursor, "commit", "commits"),
    `${formatLines(lines, history)} lines of code`,
    count(files, "file", "files"),
    count(people, "person", "people"),
  ].join("  ·  ");
};

/** The largest size, up to `size`, that fits `text` into `width`. */
function fitText(
  context: CanvasRenderingContext2D,
  text: string,
  font: (size: number) => string,
  size: number,
  width: number,
) {
  context.font = font(size);
  const { width: natural } = context.measureText(text);
  if (natural > width) context.font = font((size * width) / natural);
}

/** Captions a picture or film: whose history it is, and how far along. */
export class Titles {
  private readonly pulse: Pulse;

  constructor(
    private readonly history: History,
    private readonly fontFamily: string,
  ) {
    this.pulse = getPulse(history.commits);
  }

  draw(context: CanvasRenderingContext2D, { width, height }: Size, show: Show) {
    const { commits, name } = this.history;
    const { left, right } = TITLE_SPACE;
    const { cursor } = show.summary;
    const room = width - left - right;
    const setFont = (weight: number, stretch: string) => (size: number) =>
      `${weight} ${stretch} ${size}px ${this.fontFamily}`;
    context.save();
    context.textBaseline = "alphabetic";

    const isWide = width > height;
    const titleY = height - (isWide ? 104 : 138);
    context.textAlign = "left";
    context.fillStyle = TEXT;
    const titleRoom = isWide ? room * 0.52 : room;
    fitText(context, name, setFont(750, "expanded"), 46, titleRoom);
    context.fillText(name, left, titleY);

    const first = formatMonth(commits[0].date);
    const last = formatMonth(commits[Math.max(0, cursor - 1)].date);
    const span = first === last ? first : `${first} – ${last}`;
    const facts = describe(show);
    context.fillStyle = QUIET;
    if (isWide) {
      context.textAlign = "right";
      context.font = setFont(500, "normal")(17);
      context.fillText(span, width - right, titleY - 26);
      context.fillText(facts, width - right, titleY);
    } else {
      fitText(
        context,
        `${span}  ·  ${facts}`,
        setFont(500, "normal"),
        18,
        room,
      );
      context.fillText(`${span}  ·  ${facts}`, left, titleY + 34);
    }

    this.drawPulse(context, left, height - 52, room, show.progress);
    context.restore();
  }

  private drawPulse(
    context: CanvasRenderingContext2D,
    x: number,
    y: number,
    width: number,
    progress: number,
  ) {
    const gap = width / this.pulse.length;
    const played = progress / this.history.commits.length;
    context.lineCap = "round";
    context.lineWidth = Math.min(4, gap * 0.45);
    this.pulse.forEach(({ added, removed }, index) => {
      const barX = x + (index + 0.5) * gap;
      context.globalAlpha =
        (index + 0.5) / this.pulse.length <= played ? 1 : 0.22;
      for (const [amount, color, direction] of [
        [added, CHANGE_COLORS.added, -1],
        [removed, CHANGE_COLORS.removed, 1],
      ] as const) {
        if (amount === 0) continue;
        context.strokeStyle = color.getStyle();
        context.beginPath();
        context.moveTo(barX, y + direction * 2);
        context.lineTo(barX, y + direction * (2 + amount * 22));
        context.stroke();
      }
    });
    context.globalAlpha = 1;
  }
}
