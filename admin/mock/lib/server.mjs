import { createServer } from "node:http";

import { open, seal } from "./envelope.mjs";
import { verifyToken } from "./jwt.mjs";

/**
 * A tiny router with the backend's habits:
 * - request bodies arrive encrypted (unless the `env: test` header is sent); an empty body passes;
 * - success answers `{ message, data }` encrypted, errors plain `{ error }` (a string, or a field
 *   map with 422); 401 for a missing, wrong or revoked token; 406 for a missing permission;
 * - messages in the `lang` header's language.
 */

export class HttpError extends Error {
  constructor(status, error) {
    super(typeof error === "string" ? error : "validation");
    this.status = status;
    this.error = error;
  }
}

function readRaw(req, limit = 12 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > limit) reject(new HttpError(413, "Payload too large"));
      else chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

function sendJson(res, status, body, extraHeaders = {}) {
  const text = JSON.stringify(body);
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", ...extraHeaders });
  res.end(text);
}

export function createMockServer({ env, routes, state, messages, log = () => undefined }) {
  const exact = new Map();
  const prefixed = [];
  for (const route of routes) {
    if (route.prefix) prefixed.push(route);
    else exact.set(`${route.method} ${route.path}`, route);
  }

  const translate = (lang) => (key, values = {}) => {
    const table = messages[lang] ?? messages.en;
    const text = table[key] ?? messages.en[key] ?? key;
    return text.replace(/\{\{(\w+)\}\}/g, (_, name) => String(values[name] ?? ""));
  };

  function authenticate(ctx, route) {
    const header = String(ctx.headers.authorization ?? "");
    const token = header.startsWith("Bearer ") ? header.slice(7) : "";
    if (!token) throw new HttpError(401, ctx.t("auth.access_token_missing"));
    const payload = verifyToken(token, env.MOCK_JWT_ACCESS_SECRET);
    if (!payload?.id) {
      state.stats.unauthorized += 1;
      throw new HttpError(401, ctx.t("auth.invalid_token"));
    }
    const sessions = state.sessions.get(payload.id) ?? [];
    if (!sessions.some((entry) => entry.accessToken === token)) {
      state.stats.unauthorized += 1;
      throw new HttpError(401, ctx.t("auth.token_expired_or_invalidated"));
    }
    // Employees, sites and site supervisors live in their own practice lists (helpers.mjs allPeople).
    const { users, guards = [], sites = [], siteSupervisors = [], companyShell } = state.db;
    const people = [...users, ...guards, ...sites, ...siteSupervisors, ...(companyShell?.siteSupervisors ?? []), ...(companyShell?.staff ?? [])];
    const user = people.find((entry) => entry._id === payload.id && entry.isDeleted === 0);
    if (!user) throw new HttpError(404, ctx.t("user.user_not_found"));
    if (user.isActive !== 1) throw new HttpError(401, ctx.t("user.inactive_account"));
    if (route.auth.length > 0 && !route.auth.includes(user.userType)) {
      throw new HttpError(406, `Access denied. Required roles: [${route.auth.join(", ")}]`);
    }
    ctx.user = user;
    ctx.token = token;
    const needed = route.permissions?.[user.userType];
    if (needed && ctx.query.isPermission !== "true") {
      const role = state.db.roles.find((entry) => entry._id === user.roleId);
      if (!role) throw new HttpError(401, ctx.t("role.role_not_found"));
      const has = (name) => role.permissions.includes(name);
      const allowed = route.anyPermission ? needed.some(has) : needed.every(has);
      if (!allowed) throw new HttpError(406, ctx.t("permission.module_access_denied"));
    }
  }

  return createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://mock.local");
    const method = req.method ?? "GET";
    const started = Date.now();
    try {
      const prefixRoute = prefixed.find((route) => url.pathname.startsWith(route.prefix));
      if (prefixRoute) {
        await prefixRoute.handler({ req, res, url, method, state, env, readRaw, sendJson });
        return;
      }
      const route = exact.get(`${method} ${url.pathname}`);
      if (!route) {
        sendJson(res, 404, { error: `Route ${method} ${url.pathname} not found` });
        return;
      }
      const plain = req.headers.env === "test";
      const lang = req.headers.lang === "ar" ? "ar" : "en";
      const ctx = {
        req,
        method,
        path: url.pathname,
        query: Object.fromEntries(url.searchParams),
        headers: req.headers,
        lang,
        t: translate(lang),
        get db() {
          return state.db;
        },
        state,
        env,
        origin: `http://${req.headers.host}`,
        body: {},
      };

      if (method !== "GET" && method !== "HEAD") {
        const raw = (await readRaw(req)).toString("utf8");
        let parsed = {};
        if (raw.trim()) {
          try {
            parsed = JSON.parse(raw);
          } catch {
            throw new HttpError(400, "Invalid JSON");
          }
        }
        if (!plain && parsed && typeof parsed === "object" && Object.keys(parsed).length > 0) {
          if (typeof parsed.value !== "string") throw new HttpError(400, "ENCRYPT_DATA_IS_REQUIRED");
          try {
            parsed = open(parsed, env.MAHAM_REQUEST_KEY, env.MAHAM_REQUEST_IV);
          } catch {
            throw new HttpError(409, "Decryption failed");
          }
        }
        ctx.body = parsed ?? {};
      }

      if (route.auth) authenticate(ctx, route);
      const result = await route.handler(ctx);
      const status = result?.status ?? 200;
      const payload = {};
      if (result?.message) payload.message = ctx.t(result.message, result.values);
      if (result?.data !== undefined && result?.data !== null && result?.data !== "") payload.data = result.data;
      // Paged lists answer `{ data, meta: { total, page, limit } }` like preparePaginationResponse.
      if (result?.meta !== undefined) payload.meta = result.meta;
      sendJson(res, status, plain ? payload : seal(payload, env.MAHAM_RESPONSE_KEY, env.MAHAM_RESPONSE_IV));
      log(`${method} ${url.pathname} ${status} ${Date.now() - started}ms`);
    } catch (error) {
      if (error instanceof HttpError) {
        sendJson(res, error.status, { error: error.error });
        log(`${method} ${url.pathname} ${error.status}`);
      } else {
        console.error("[mock]", error);
        sendJson(res, 500, { error: "Internal server error" });
      }
    }
  });
}
