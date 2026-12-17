import type Redis from "ioredis";
import { StatusCodes } from "http-status-codes";
import { throwError } from "../handler/errorHandler";

/*
 * Two-step sign-in (Google Authenticator). The code alone must never be enough to sign in:
 * - a correct password opens a 5-minute window for that account (open);
 * - google2fa-login only works inside that window (require), and the window closes after a
 *   successful sign-in (close) or after 5 wrong codes (recordFailure), so each password
 *   sign-in allows at most 5 guesses;
 * - after 10 wrong codes the account's code step is locked for 15 minutes, counted from the
 *   last wrong code.
 * The request stays the same (email or mobile plus the code), so every app and portal keeps working.
 */
export const TWO_FACTOR_WINDOW_SECONDS = 5 * 60;
export const TWO_FACTOR_TRIES_PER_SIGN_IN = 5;
export const TWO_FACTOR_MAX_FAILURES = 10;
export const TWO_FACTOR_LOCK_SECONDS = 15 * 60;

const keysFor = (userId: string) => ({
    window: `g2a_window:${userId}`,
    tries: `g2a_tries:${userId}`,
    failures: `g2a_failures:${userId}`,
});

export function createTwoFactorGuard(redis: Redis) {
    /** Called after a correct password. Starts a fresh window with 5 tries. */
    async function open(userId: string) {
        const keys = keysFor(userId);
        await redis.multi().set(keys.window, "1", "EX", TWO_FACTOR_WINDOW_SECONDS).del(keys.tries).exec();
    }

    async function close(userId: string, clearFailures: boolean) {
        const keys = keysFor(userId);
        const remove = [keys.window, keys.tries, ...(clearFailures ? [keys.failures] : [])];
        await redis.del(...remove);
    }

    /** Throws unless a correct password opened the window and the account is not locked. */
    async function require(userId: string) {
        const keys = keysFor(userId);
        const [failures, window] = await redis.mget(keys.failures, keys.window);
        if (Number(failures ?? 0) >= TWO_FACTOR_MAX_FAILURES)
            return throwError("auth.g2a_too_many_attempts", StatusCodes.BAD_REQUEST);
        if (window === null) return throwError("auth.g2a_sign_in_again", StatusCodes.BAD_REQUEST);
    }

    /** Counts a wrong code. Closes the window after the last allowed try; throws once locked. */
    async function recordFailure(userId: string) {
        const keys = keysFor(userId);
        const results = await redis
            .multi()
            .incr(keys.tries)
            .expire(keys.tries, TWO_FACTOR_WINDOW_SECONDS)
            .incr(keys.failures)
            .expire(keys.failures, TWO_FACTOR_LOCK_SECONDS)
            .exec();
        const tries = Number(results?.[0]?.[1] ?? 0);
        const failures = Number(results?.[2]?.[1] ?? 0);
        if (tries >= TWO_FACTOR_TRIES_PER_SIGN_IN || failures >= TWO_FACTOR_MAX_FAILURES) await close(userId, false);
        if (failures >= TWO_FACTOR_MAX_FAILURES)
            return throwError("auth.g2a_too_many_attempts", StatusCodes.BAD_REQUEST);
    }

    return { open, close, require, recordFailure };
}
