import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  renameSync,
  rmSync,
} from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";

import { runScript } from "./lib/cli.ts";

const HELP = `Usage: pnpm normalize:lofi [options]

Normalize top-level audio files with FFmpeg's two-pass loudnorm filter.

Options:
  --input-dir <path>    Input directory (default: public/lofi-pixel-study)
  --output-dir <path>   Output directory (default: <input-dir>/normalized)
  --target-lufs <value> Integrated loudness target (default: -14)
  --true-peak <value>   True-peak target in dBTP (default: -1)
  --lra <value>         Loudness range target (default: 11)
  --extensions <list>   Comma-separated extensions (default: .mp3,.wav,.ogg,.m4a)
  --overwrite           Safely replace each source file after normalization
  --dry-run             Show planned files without invoking FFmpeg
  -h, --help            Show this help message`;

// Other extensions use FFmpeg's default encoder for the format.
const CODEC_ARGS: Record<string, string[]> = {
  ".mp3": ["-codec:a", "libmp3lame", "-b:a", "192k"],
  ".wav": ["-codec:a", "pcm_s16le"],
  ".ogg": ["-codec:a", "libvorbis", "-q:a", "5"],
  ".m4a": ["-codec:a", "aac", "-b:a", "192k"],
};

type LoudnormStats = {
  input_i: string;
  input_lra: string;
  input_thresh: string;
  input_tp: string;
  target_offset: string;
};

function parseNumber(value: string, option: string) {
  const parsed = Number(value);

  if (!value.trim() || !Number.isFinite(parsed)) {
    throw new Error(`${option} must be a finite number.`);
  }

  return parsed;
}

function runFfmpeg(args: string[], stderr: "pipe" | "inherit") {
  const result = spawnSync("ffmpeg", ["-hide_banner", ...args], {
    encoding: "utf8",
    stdio: ["ignore", "inherit", stderr],
    windowsHide: true,
  });

  if (result.error) {
    throw new Error(
      `Could not run ffmpeg. Check that it is installed and on PATH. (${result.error.message})`,
    );
  }

  if (result.status !== 0) {
    throw new Error(`ffmpeg failed.\n${result.stderr ?? ""}`.trim());
  }

  return result.stderr;
}

function measureLoudness(source: string, loudnorm: string) {
  const output = runFfmpeg(
    [
      "-nostats",
      "-i",
      source,
      "-af",
      `${loudnorm}:print_format=json`,
      "-f",
      "null",
      "-",
    ],
    "pipe",
  );

  try {
    // The stats are a flat JSON object at the end of FFmpeg's log.
    return JSON.parse(
      output.slice(output.lastIndexOf("{"), output.lastIndexOf("}") + 1),
    ) as LoudnormStats;
  } catch {
    throw new Error(`Could not parse loudnorm JSON for '${source}'.`);
  }
}

function normalizeFile(source: string, destination: string, loudnorm: string) {
  const { base, dir, ext, name } = path.parse(destination);

  console.log(`\nAnalyzing: ${base}`);
  const stats = measureLoudness(source, loudnorm);
  console.log(
    `  Input:  ${stats.input_i} LUFS, ${stats.input_tp} dBTP, LRA ${stats.input_lra} LU`,
  );

  const filter = [
    loudnorm,
    `measured_I=${stats.input_i}`,
    `measured_TP=${stats.input_tp}`,
    `measured_LRA=${stats.input_lra}`,
    `measured_thresh=${stats.input_thresh}`,
    `offset=${stats.target_offset}`,
    "linear=true",
    "print_format=summary",
  ].join(":");

  console.log(`Writing:   ${destination}`);
  mkdirSync(dir, { recursive: true });

  // Rename only once finished, so a failed run never leaves a partial file.
  const temporary = path.join(dir, `.${name}.normalized${ext}`);

  try {
    runFfmpeg(
      [
        "-y",
        "-i",
        source,
        "-af",
        filter,
        ...(CODEC_ARGS[ext.toLowerCase()] ?? []),
        temporary,
      ],
      "inherit",
    );
    renameSync(temporary, destination);
  } finally {
    rmSync(temporary, { force: true });
  }
}

runScript(() => {
  // parseArgs only accepts negative numbers in the `--option=-14` form.
  const args: string[] = [];
  for (const argument of process.argv.slice(2)) {
    if (/^-[\d.]/.test(argument)) args.push(`${args.pop()}=${argument}`);
    else args.push(argument);
  }

  const { values } = parseArgs({
    args,
    options: {
      "input-dir": { type: "string", default: "public/lofi-pixel-study" },
      "output-dir": { type: "string" },
      "target-lufs": { type: "string", default: "-14" },
      "true-peak": { type: "string", default: "-1" },
      lra: { type: "string", default: "11" },
      extensions: { type: "string", default: ".mp3,.wav,.ogg,.m4a" },
      overwrite: { type: "boolean", default: false },
      "dry-run": { type: "boolean", default: false },
      help: { type: "boolean", short: "h" },
    },
  });

  if (values.help) {
    console.log(HELP);
    return;
  }

  const targetLufs = parseNumber(values["target-lufs"], "--target-lufs");
  const truePeak = parseNumber(values["true-peak"], "--true-peak");
  const loudnessRange = parseNumber(values.lra, "--lra");
  const loudnorm = `loudnorm=I=${targetLufs}:TP=${truePeak}:LRA=${loudnessRange}`;

  const extensions = new Set(
    values.extensions
      .split(",")
      .map((extension) => extension.trim().toLowerCase().replace(/^\.?/, ".")),
  );
  const inputDirectory = path.resolve(values["input-dir"]);
  const outputDirectory = values.overwrite
    ? inputDirectory
    : path.resolve(
        values["output-dir"] ?? path.join(inputDirectory, "normalized"),
      );

  const files = readdirSync(inputDirectory, { withFileTypes: true })
    .filter(
      (entry) =>
        entry.isFile() &&
        extensions.has(path.extname(entry.name).toLowerCase()),
    )
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b, "en"));

  if (files.length === 0) {
    console.log(`No matching audio files found in ${inputDirectory}`);
    return;
  }

  console.log(`Normalizing ${files.length} file(s)`);
  console.log(
    `Target: ${targetLufs} LUFS, true peak: ${truePeak} dBTP, LRA: ${loudnessRange} LU`,
  );

  for (const file of files) {
    const destination = path.join(outputDirectory, file);

    if (!values.overwrite && existsSync(destination)) {
      console.log(`\nSkipping:  ${file} (already exists in output directory)`);
    } else if (values["dry-run"]) {
      console.log(
        `Would ${values.overwrite ? "overwrite" : "write"}: ${destination}`,
      );
    } else {
      normalizeFile(path.join(inputDirectory, file), destination, loudnorm);
    }
  }

  console.log("\nDone.");
});
