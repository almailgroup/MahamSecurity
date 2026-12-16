import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));

/** Reads admin/.env.mock (FAKE test values, committed). Values already in the environment win. */
export function loadMockEnv() {
  const file = join(here, "..", "..", ".env.mock");
  const values = {};
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
    if (match) values[match[1]] = match[2];
  }
  return { ...values, ...Object.fromEntries(Object.entries(process.env).filter(([key]) => key in values)) };
}
