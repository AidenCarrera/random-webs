/** Runs a script, printing expected failures without a stack trace. */
export function runScript(main: () => void) {
  try {
    main();
  } catch (error) {
    console.error(
      `Error: ${error instanceof Error ? error.message : String(error)}`,
    );
    process.exitCode = 1;
  }
}

export function parseBaseUrl(value = "") {
  if (!URL.parse(value)?.protocol.match(/^https?:$/)) {
    throw new Error("--base-url requires an http or https URL.");
  }

  return value;
}
