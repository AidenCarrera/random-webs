import type { History } from "./history";

/**
 * Sends how far along it is, from 0 to 1, and then the history, each on a line
 * of its own. Errors from before the first progress are thrown right away.
 */
export async function sendHistory(
  load: (onProgress: (share: number) => void) => Promise<History>,
): Promise<ReadableStream<Uint8Array>> {
  const { readable, writable } = new TextEncoderStream();
  const writer = writable.getWriter();
  const send = (value: number | History) =>
    writer.write(`${JSON.stringify(value)}\n`);
  const started = Promise.withResolvers<void>();
  let last = 0;

  const loading = load((share) => {
    started.resolve();
    const rounded = Math.round(share * 100) / 100;
    if (rounded === last) return;
    last = rounded;
    // Fails when nobody is listening anymore, which is fine.
    send(rounded).catch(() => {});
  });
  loading
    .then(async (history) => {
      await send(history);
      await writer.close();
    })
    .catch((error) => writer.abort(error))
    .catch(() => {});

  await Promise.race([started.promise, loading]);
  return readable;
}

export async function receiveHistory(
  { body }: Response,
  onProgress: (share: number) => void,
): Promise<History> {
  const reader = body!.pipeThrough(new TextDecoderStream()).getReader();
  let rest = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) throw new Error("The history was cut short.");
    const lines = (rest + value).split("\n");
    rest = lines.pop()!;
    for (const line of lines) {
      const item: number | History = JSON.parse(line);
      if (typeof item !== "number") return item;
      onProgress(item);
    }
  }
}
