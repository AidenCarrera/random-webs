import { getHourName } from "./look";

const PAPER = "#f7f2e7";
const INK = "#33402f";
const SEAL = "#b8432b";

/** Mounts a picture of the garden on paper, with a title and a red seal. */
export function createPostcard(
  picture: HTMLCanvasElement,
  hour: number,
  font: string,
) {
  const { width, height } = picture;
  const margin = Math.round(Math.min(width, height) * 0.045);
  const foot = margin * 2.1;
  const card = document.createElement("canvas");
  card.width = width + margin * 2;
  card.height = height + margin + foot;

  const context = card.getContext("2d")!;
  context.fillStyle = PAPER;
  context.fillRect(0, 0, card.width, card.height);
  context.drawImage(picture, margin, margin);

  const middle = margin + height + foot / 2;
  context.fillStyle = INK;
  context.font = `${margin * 0.62}px ${font}`;
  context.textBaseline = "middle";
  context.fillText(
    `Zen Garden, ${getHourName(hour).toLowerCase()}`,
    margin,
    middle,
  );

  const size = margin * 0.95;
  context.translate(margin + width - size / 2, middle);
  context.rotate(-0.04);
  context.fillStyle = SEAL;
  context.beginPath();
  context.roundRect(-size / 2, -size / 2, size, size, size * 0.16);
  context.fill();
  // Three raked rings around a stone.
  context.strokeStyle = context.fillStyle = PAPER;
  context.lineWidth = size * 0.05;
  for (const radius of [0.17, 0.27, 0.37]) {
    context.beginPath();
    context.arc(0, 0, size * radius, 0, Math.PI * 2);
    context.stroke();
  }
  context.beginPath();
  context.arc(0, 0, size * 0.07, 0, Math.PI * 2);
  context.fill();
  return card.toDataURL("image/png");
}
