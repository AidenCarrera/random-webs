/**
 * Loads a web font for a canvas. Takes the value of a CSS `font`, but only its first family, because the Arial
 * behind Next's fallback is missing on Linux and Android, and one missing font fails the whole list.
 */
export async function loadFont(font: string) {
  // Without a connection the canvas keeps its fallback font.
  await document.fonts.load(font.split(",")[0]).catch(() => {});
}
