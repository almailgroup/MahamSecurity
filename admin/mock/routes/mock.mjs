/** Practice-server controls for tests: counters and a reset. Not part of the real backend. */
const routes = [
  {
    prefix: "/__mock/",
    async handler({ res, url, method, state, sendJson }) {
      if (url.pathname === "/__mock/health") return sendJson(res, 200, { ok: true });
      if (url.pathname === "/__mock/stats" && method === "GET") return sendJson(res, 200, state.stats);
      if (url.pathname === "/__mock/reset" && method === "POST") {
        state.reset();
        return sendJson(res, 200, { ok: true });
      }
      return sendJson(res, 404, { error: "Not found" });
    },
  },
];

export default routes;
