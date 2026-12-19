/*
 * Settings that only matter for where the server is hosted. Each one is optional: when it is
 * not set, the server behaves exactly as it did before these settings existed.
 * backend/DEPLOY.md explains when to set them.
 */

type Env = Record<string, string | undefined>;

const ON = /^(1|true|yes|on)$/i;
const OFF = /^(0|false|no|off)$/i;

const isProductionOrStaging = (env: Env) => env.NODE_ENV === "production" || env.NODE_ENV === "staging";

/** Reads an on/off setting; undefined when it is not set or not recognised. */
function onOff(value: string | undefined): boolean | undefined {
    const text = (value ?? "").trim();
    if (ON.test(text)) return true;
    if (OFF.test(text)) return false;
    return undefined;
}

/**
 * RUN_SCHEDULED_JOBS: whether this server runs the scheduled jobs (reminders, attendance
 * checks, notifications). Exactly one server may run them, or users get everything twice.
 * Not set: on in production and staging, as before.
 */
export function shouldRunScheduledJobs(env: Env): boolean {
    return onOff(env.RUN_SCHEDULED_JOBS) ?? isProductionOrStaging(env);
}

/**
 * LOG_FILES: whether to also write log files under logs/. Hosting services that collect the
 * console output don't need them. Not set: on in production and staging, as before.
 */
export function fileLogsEnabled(env: Env): boolean {
    return onOff(env.LOG_FILES) ?? isProductionOrStaging(env);
}

/**
 * TRUST_PROXY: Express's "trust proxy" setting, so req.ip is the visitor's address and not the
 * address of the load balancer in front. Accepts a number of proxies ("1") or a list of
 * addresses or names ("loopback, linklocal, uniquelocal"). "true" is refused because it would
 * let anyone fake their address. Not set: Express's default, as before.
 */
export function trustProxySetting(env: Env): number | string | false | undefined {
    const text = (env.TRUST_PROXY ?? "").trim();
    if (!text) return undefined;
    if (/^\d+$/.test(text)) return Number(text);
    if (OFF.test(text)) return false;
    if (ON.test(text)) {
        console.warn('TRUST_PROXY "true" is ignored: it would trust any address. Use a number of proxies instead.');
        return undefined;
    }
    return text;
}
