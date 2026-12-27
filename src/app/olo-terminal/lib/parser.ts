import { ShellError } from "./shell";

export type SimpleCommand = {
  /** Still quoted, because variables are filled in right before it runs. */
  words: string[];
  redirect?: { target: string; isAppend: boolean };
};

export type Pipeline = {
  /** What joins it to the pipeline before it. */
  operator: ";" | "&&" | "||";
  commands: SimpleCommand[];
};

// Operators, or words. A quote that is never closed counts as a plain
// character, so "cowsay it's fine" works.
const TOKENS =
  /&&|\|\||>>|[;|>]|(?:\\.|"(?:\\.|[^"\\])*"|'[^']*'|[^\s;|>&"'\\]|&(?!&)|["'\\])+/g;
const OPERATOR = /^(&&|\|\||>>|[;|>])$/;

const createSyntaxError = (token = "newline") =>
  new ShellError(`bash: syntax error near unexpected token \`${token}'`);

const isEmpty = ({ words, redirect }: SimpleCommand) =>
  words.length === 0 && !redirect;

export function parse(line: string): Pipeline[] {
  const tokens = line.match(TOKENS) ?? [];
  let command: SimpleCommand = { words: [] };
  let pipeline: Pipeline = { operator: ";", commands: [command] };
  const pipelines = [pipeline];

  while (tokens.length > 0) {
    const token = tokens.shift()!;

    if (token === ">" || token === ">>") {
      const target = tokens.shift();
      if (!target || OPERATOR.test(target)) throw createSyntaxError(target);
      command.redirect = { target, isAppend: token === ">>" };
    } else if (
      token === "|" ||
      token === ";" ||
      token === "&&" ||
      token === "||"
    ) {
      if (isEmpty(command)) throw createSyntaxError(token);
      command = { words: [] };
      if (token === "|") {
        pipeline.commands.push(command);
      } else {
        pipeline = { operator: token, commands: [command] };
        pipelines.push(pipeline);
      }
    } else {
      command.words.push(token);
    }
  }

  if (isEmpty(command)) {
    const endsWithSemicolon =
      pipeline.operator === ";" && pipeline.commands.length === 1;
    if (!endsWithSemicolon) throw createSyntaxError();
    pipelines.pop();
  }
  return pipelines;
}

type Env = Record<string, string>;

const expandVariables = (text: string, env: Env) =>
  text.replace(
    /\\(["\\$])|\$(?:\{(\w+)\}|(\w+))/g,
    (_, escaped?: string, braced?: string, plain?: string) => {
      const name = braced ?? plain;
      if (name === undefined) return escaped ?? "";
      return Object.hasOwn(env, name) ? env[name] : "";
    },
  );

/** Takes the quotes off a word and fills in its variables. */
export const expandWord = (word: string, env: Env) =>
  word.replace(
    /'([^']*)'|"((?:\\.|[^"\\])*)"|\\(.)|\$(?:\{\w+\}|\w+)/g,
    (match, single?: string, double?: string, escaped?: string) =>
      single ?? escaped ?? expandVariables(double ?? match, env),
  );

/** Fills in !!, !3, and !ls from the history. */
export const expandHistory = (line: string, history: string[]) =>
  line.replace(/!(!|\d+|[a-z_]+)/gi, (event, target: string) => {
    let match: string | undefined;
    if (target === "!") match = history.at(-1);
    else if (/^\d/.test(target)) match = history[Number(target) - 1];
    else match = history.findLast((entry) => entry.startsWith(target));

    if (match === undefined) {
      throw new ShellError(`bash: ${event}: event not found`);
    }
    return match;
  });
