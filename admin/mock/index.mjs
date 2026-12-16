/**
 * Practice server: emulates the Maham backend endpoints the Admin panel uses, with the same paths,
 * encryption (FAKE keys from admin/.env.mock), answers and errors, on fictional Kuwait data.
 *
 *   node mock/index.mjs            (port MOCK_PORT, default 4010)
 *
 * Each feature adds `mock/routes/<area>.mjs` (default export: a list of routes) and, when it needs
 * data, `mock/data/<area>.mjs` (default export: an object merged into the database). Both folders
 * are loaded automatically; nothing else needs to change.
 */
import { readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { loadMockEnv } from "./lib/env.mjs";
import { createMockServer } from "./lib/server.mjs";
import { createState } from "./lib/state.mjs";

const here = dirname(fileURLToPath(import.meta.url));

const isPlainObject = (value) => typeof value === "object" && value !== null && !Array.isArray(value);

/** Lists are joined and objects merged, so two areas can both add `users` or `messages.en`. */
function merge(target, source) {
  const out = { ...target };
  for (const [key, value] of Object.entries(source ?? {})) {
    if (Array.isArray(out[key]) && Array.isArray(value)) out[key] = [...out[key], ...value];
    else if (isPlainObject(out[key]) && isPlainObject(value)) out[key] = merge(out[key], value);
    else out[key] = value;
  }
  return out;
}

async function loadFolder(folder) {
  const directory = join(here, folder);
  const files = readdirSync(directory)
    .filter((name) => name.endsWith(".mjs"))
    .sort();
  const modules = [];
  for (const name of files) {
    const loaded = await import(pathToFileURL(join(directory, name)).href);
    modules.push({ name, value: loaded.default });
  }
  return modules;
}

export async function startMock({ port, quiet = false } = {}) {
  const env = loadMockEnv();
  let seed = {};
  for (const { value } of await loadFolder("data")) seed = merge(seed, value);
  const routes = (await loadFolder("routes")).flatMap(({ value }) => value);
  const state = createState(seed, env);
  const server = createMockServer({
    env,
    routes,
    state,
    messages: seed.messages ?? { en: {}, ar: {} },
    log: quiet ? undefined : (line) => console.log(`[mock] ${line}`),
  });
  // Live events (Socket.IO) on the same port: mock/sockets/*.mjs.
  for (const { value } of await loadFolder("sockets")) await value({ server, state, env });
  const listenPort = port ?? Number(env.MOCK_PORT || 4010);
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(listenPort, "127.0.0.1", resolve);
  });
  const address = server.address();
  return { server, port: typeof address === "object" && address ? address.port : listenPort, state };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const { port } = await startMock();
  console.log(`[mock] Maham practice server on http://localhost:${port} (fake data, fake keys)`);
}
