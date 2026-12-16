#!/usr/bin/env node
/**
 * `npm run dev:mock`: the practice server (mock/, fake data and FAKE keys from .env.mock) plus
 * `next dev` connected to it. Sign in with an account from mock/data/auth.mjs, for example
 * fahad.admin@example.com / Secret@123. Stop with Ctrl+C.
 */
import { loadMockEnv } from "../mock/lib/env.mjs";
import { startApp, startPracticeServer } from "./lib/stack.mjs";

const mockPort = Number(loadMockEnv().MOCK_PORT || 4010);
const mock = await startPracticeServer({ port: mockPort, quiet: false });
console.log(`[mock] practice server on ${mock.url} (fake data, fake keys)`);
const app = await startApp({ mode: "dev", mockPort: mock.port, port: Number(process.env.PORT || 3000) });
console.log(`[dev:mock] app on ${app.baseUrl} — sign in as fahad.admin@example.com / Secret@123`);

const stop = async () => {
  app.stop();
  await mock.stop();
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
app.child.once("exit", () => void mock.stop().then(() => process.exit(0)));
