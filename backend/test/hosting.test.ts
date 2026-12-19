/*
 * Tests for the hosting settings (backend/DEPLOY.md). Run with: npm test
 * They need no database, Redis or network.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildRedisConnection } from "../src/utils/helper/redisConnection";
import { fileLogsEnabled, shouldRunScheduledJobs, trustProxySetting } from "../src/utils/config/hostingOptions";

test("Redis: host and port, as before", () => {
    const { url, options } = buildRedisConnection({ REDIS_HOST: "cache.internal", REDIS_PORT: "6380" });
    assert.equal(url, undefined);
    assert.deepEqual(options, { host: "cache.internal", port: 6380, family: 4 });
});

test("Redis: localhost or no host means 127.0.0.1 on 6379, as before", () => {
    assert.deepEqual(buildRedisConnection({ REDIS_HOST: "localhost" }).options, { host: "127.0.0.1", port: 6379, family: 4 });
    assert.deepEqual(buildRedisConnection({}).options, { host: "127.0.0.1", port: 6379, family: 4 });
});

test("Redis: optional user name, password and TLS", () => {
    const { options } = buildRedisConnection({
        REDIS_HOST: "redis.example.com",
        REDIS_PORT: "6379",
        REDIS_USERNAME: " app ",
        REDIS_PASSWORD: "pw",
        REDIS_TLS: "true",
    });
    assert.equal(options.username, "app");
    assert.equal(options.password, "pw");
    assert.deepEqual(options.tls, { servername: "redis.example.com" });
});

test("Redis: REDIS_URL wins over host and port", () => {
    const link = "rediss://default:pw@redis.example.com:6380";
    const { url, options } = buildRedisConnection({ REDIS_URL: ` ${link} `, REDIS_HOST: "other", REDIS_PORT: "1" });
    assert.equal(url, link);
    assert.deepEqual(options, { family: 4 });
});

test("Redis: address family 6 or 0 on request, otherwise 4", () => {
    assert.equal(buildRedisConnection({ REDIS_FAMILY: "6" }).options.family, 6);
    assert.equal(buildRedisConnection({ REDIS_URL: "redis://x:6379", REDIS_FAMILY: "0" }).options.family, 0);
    assert.equal(buildRedisConnection({ REDIS_FAMILY: "5" }).options.family, 4);
});

test("Scheduled jobs: not set keeps the old rule (on only in production and staging)", () => {
    assert.equal(shouldRunScheduledJobs({ NODE_ENV: "production" }), true);
    assert.equal(shouldRunScheduledJobs({ NODE_ENV: "staging" }), true);
    assert.equal(shouldRunScheduledJobs({ NODE_ENV: "development" }), false);
    assert.equal(shouldRunScheduledJobs({}), false);
});

test("Scheduled jobs: RUN_SCHEDULED_JOBS turns them off or on", () => {
    assert.equal(shouldRunScheduledJobs({ NODE_ENV: "production", RUN_SCHEDULED_JOBS: "false" }), false);
    assert.equal(shouldRunScheduledJobs({ NODE_ENV: "production", RUN_SCHEDULED_JOBS: " OFF " }), false);
    assert.equal(shouldRunScheduledJobs({ NODE_ENV: "development", RUN_SCHEDULED_JOBS: "true" }), true);
    // Anything unrecognised falls back to the old rule.
    assert.equal(shouldRunScheduledJobs({ NODE_ENV: "production", RUN_SCHEDULED_JOBS: "maybe" }), true);
});

test("Log files: not set keeps the old rule; LOG_FILES=false turns them off", () => {
    assert.equal(fileLogsEnabled({ NODE_ENV: "production" }), true);
    assert.equal(fileLogsEnabled({ NODE_ENV: "development" }), false);
    assert.equal(fileLogsEnabled({ NODE_ENV: "production", LOG_FILES: "false" }), false);
    assert.equal(fileLogsEnabled({ NODE_ENV: "development", LOG_FILES: "1" }), true);
});

test("Trust proxy: numbers, lists and off; never 'true'", () => {
    assert.equal(trustProxySetting({}), undefined);
    assert.equal(trustProxySetting({ TRUST_PROXY: "  " }), undefined);
    assert.equal(trustProxySetting({ TRUST_PROXY: "1" }), 1);
    assert.equal(trustProxySetting({ TRUST_PROXY: "loopback, linklocal, uniquelocal" }), "loopback, linklocal, uniquelocal");
    assert.equal(trustProxySetting({ TRUST_PROXY: "false" }), false);
    const warn = console.warn;
    console.warn = () => undefined;
    try {
        assert.equal(trustProxySetting({ TRUST_PROXY: "true" }), undefined);
    } finally {
        console.warn = warn;
    }
});
