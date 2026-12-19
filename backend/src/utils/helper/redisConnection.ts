import type { RedisOptions } from "ioredis";

type Env = Record<string, string | undefined>;

export interface RedisConnection {
    /** Set when REDIS_URL is given; pass it to ioredis together with options. */
    url?: string;
    options: RedisOptions;
}

const isOn = (value?: string) => /^(1|true|yes|on)$/i.test((value ?? "").trim());

/** 4 (default, as before), 6 for IPv6-only private networks, or 0 to let the system choose. */
function addressFamily(env: Env): number {
    const family = Number(env.REDIS_FAMILY);
    return family === 0 || family === 6 ? family : 4;
}

/**
 * Works out how to reach Redis from the server's settings, without connecting.
 *
 * - REDIS_URL (redis://… or rediss://… for TLS) is used as given. Managed Redis services
 *   (Render Key Value, Upstash, Railway and others) hand out this form, password included.
 * - Otherwise REDIS_HOST and REDIS_PORT, as before, plus the optional REDIS_USERNAME,
 *   REDIS_PASSWORD and REDIS_TLS=true. "localhost" still means 127.0.0.1.
 */
export function buildRedisConnection(env: Env): RedisConnection {
    const family = addressFamily(env);

    const url = env.REDIS_URL?.trim();
    if (url) {
        // ioredis reads the user, password and database from the link, and turns on TLS for rediss://.
        return { url, options: { family } };
    }

    const rawHost = env.REDIS_HOST?.trim();
    const host = !rawHost || rawHost === "localhost" ? "127.0.0.1" : rawHost;
    const options: RedisOptions = {
        host,
        port: Number(env.REDIS_PORT) || 6379,
        family,
    };
    const username = env.REDIS_USERNAME?.trim();
    if (username) options.username = username;
    if (env.REDIS_PASSWORD) options.password = env.REDIS_PASSWORD;
    if (isOn(env.REDIS_TLS)) options.tls = { servername: host };
    return { options };
}
