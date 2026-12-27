import { readdir, readFile } from "node:fs/promises";
import { stripTypeScriptTypes } from "node:module";
import path from "node:path";

// The bundler can't build audio worklets, so the browser loads the engine as
// plain modules: the files next door without their types, made at build time.
export const dynamic = "force-static";
export const dynamicParams = false;

const folder = path.join(process.cwd(), "src/app/beat-maker/engine");

export async function generateStaticParams() {
  const files = await readdir(folder);
  return files.filter((file) => file.endsWith(".ts")).map((file) => ({ file }));
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ file: string }> },
) {
  const { file } = await params;
  const source = await readFile(path.join(folder, file), "utf8");
  return new Response(stripTypeScriptTypes(source), {
    headers: {
      "Content-Type": "text/javascript; charset=utf-8",
      // Has to match the page it came with, so ask again every time.
      "Cache-Control": "no-cache",
    },
  });
}
