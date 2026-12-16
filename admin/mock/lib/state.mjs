/**
 * In-memory state, like the backend's Mongo and Redis: the seeded data (`db`), sessions per user
 * (access + refresh tokens, like the backend's Redis list per user id), one-time code tokens,
 * uploaded files and counters. `reset()` puts everything back as seeded (used between tests).
 */
export function createState(seed, env) {
  const state = {
    env,
    db: {},
    /** userId → [{ accessToken, refreshToken, deviceId }] */
    sessions: new Map(),
    /** token → { userId, type, verifyType, contact, code, createdAt, verified, ... } */
    otpTokens: new Map(),
    /** S3 key → { type, body } */
    files: new Map(),
    stats: {},
    reset() {
      state.db = structuredClone(seed);
      state.sessions.clear();
      state.otpTokens.clear();
      state.files.clear();
      state.stats = { logins: 0, refreshes: 0, refreshFailures: 0, logouts: 0, unauthorized: 0 };
    },
  };
  state.reset();
  return state;
}
