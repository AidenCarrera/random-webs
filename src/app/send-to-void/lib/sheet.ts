/** Small enough to look like dust, and big enough for phones to keep up. */
const MAX_SCRAPS = 9000;
const MIN_SCRAP_SIZE = 3;
/** Extra pixels, so letters stay sharp. */
const DETAIL = 2;

/** Splits text where a reader would, so emoji stay in one piece. */
const segmenter = new Intl.Segmenter();

/** A picture of a message, and where it was on the page. */
export type Sheet = {
  canvas: HTMLCanvasElement;
  left: number;
  top: number;
  width: number;
  height: number;
  scrapSize: number;
  /** Five numbers per scrap: page x and y, sheet x and y, and luck. */
  scraps: Float32Array;
};

/** Draws a text field's letters exactly where the browser put them. */
function drawText(
  context: CanvasRenderingContext2D,
  field: HTMLTextAreaElement,
) {
  const style = getComputedStyle(field);
  const { left, top, width, height } = field.getBoundingClientRect();
  const copy = document.createElement("div");
  for (const name of [
    "font",
    "letter-spacing",
    "line-height",
    "padding",
    "text-align",
    "direction",
  ]) {
    copy.style.setProperty(name, style.getPropertyValue(name));
  }
  Object.assign(copy.style, {
    position: "fixed",
    left: `${left}px`,
    top: `${top - field.scrollTop}px`,
    width: `${width}px`,
    boxSizing: "border-box",
    whiteSpace: "pre-wrap",
    overflowWrap: "break-word",
    visibility: "hidden",
  });
  copy.textContent = field.value;
  document.body.append(copy);

  context.save();
  // Lines that are scrolled out of sight stay out of sight.
  context.beginPath();
  context.rect(left, top, width, height);
  context.clip();
  context.font = style.font;
  context.fillStyle = style.color;
  context.textAlign = "center";
  context.textBaseline = "middle";

  const range = document.createRange();
  const draw = (letters: string, index: number) => {
    range.setStart(copy.firstChild!, index);
    range.setEnd(copy.firstChild!, index + letters.length);
    const boxes = range.getClientRects();
    // A long word can run over several lines.
    if (boxes.length > 1 && letters.length > 1) {
      for (const { segment, index: start } of segmenter.segment(letters)) {
        if (segment === letters) break;
        draw(segment, index + start);
      }
      return;
    }
    const box = range.getBoundingClientRect();
    context.fillText(
      letters,
      box.left + box.width / 2,
      box.top + box.height / 2,
    );
  };
  // Whole words, because some scripts join their letters.
  for (const { 0: word, index } of field.value.matchAll(/\S+/g)) {
    draw(word, index);
  }
  context.restore();
  copy.remove();
}

/** Tears up a sheet, leaving out the empty parts. */
function tearUp(canvas: HTMLCanvasElement, left: number, top: number) {
  const context = canvas.getContext("2d")!;
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
  const width = canvas.width / DETAIL;
  const height = canvas.height / DETAIL;

  const hasInk = (x: number, y: number, size: number) => {
    for (let dy = 0; dy < size; dy++) {
      for (let dx = 0; dx < size; dx++) {
        const column = Math.floor((x + dx) * DETAIL);
        const row = Math.floor((y + dy) * DETAIL);
        if (column >= canvas.width || row >= canvas.height) continue;
        if (data[(row * canvas.width + column) * 4 + 3] > 20) return true;
      }
    }
    return false;
  };

  for (let size = MIN_SCRAP_SIZE; ; size++) {
    const scraps: number[] = [];
    for (let y = 0; y < height; y += size) {
      for (let x = 0; x < width; x += size) {
        if (!hasInk(x, y, size)) continue;
        const middle = size / 2;
        scraps.push(left + x + middle, top + y + middle, x, y, Math.random());
      }
    }
    if (scraps.length / 5 <= MAX_SCRAPS) {
      return { scrapSize: size, scraps: new Float32Array(scraps) };
    }
  }
}

/** Takes a picture of the message as it looks on the page right now. */
export function createSheet(
  area: DOMRect,
  field: HTMLTextAreaElement,
  photo: HTMLImageElement | null,
): Sheet {
  const { left, top, width, height } = area;
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(width * DETAIL);
  canvas.height = Math.ceil(height * DETAIL);
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  context.scale(DETAIL, DETAIL);
  context.translate(-left, -top);
  if (photo?.complete) {
    const box = photo.getBoundingClientRect();
    context.drawImage(photo, box.left, box.top, box.width, box.height);
  }
  if (field.value) drawText(context, field);
  return { canvas, left, top, width, height, ...tearUp(canvas, left, top) };
}
