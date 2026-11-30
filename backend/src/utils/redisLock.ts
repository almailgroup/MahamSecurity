import Redlock from 'redlock';
import redisClient from './helper/redisHelper';

export { redisClient };

// Initialize Redlock with Redis client
export const redlock = new Redlock(
  [redisClient],  // Pass Redis client here
  {
    retryCount: 3,
    retryDelay: 200,
    retryJitter: 100,
  }
);

export const acquireLock = async (lockKey: string, ttlMs = 10000) => {
    try {
        return await redlock.acquire([lockKey], ttlMs);
    } catch (err: any) {
        if (err.name === "ExecutionError") {
            return null;
        }
        throw err;  // Re-throw unexpected errors
    }
};

// Helper function to release the lock
export const releaseLock = async (lock: unknown) => {
    if (!lock || typeof lock === "string") {
        return;
    }
    try {
        await redlock.release(lock as Parameters<typeof redlock.release>[0]);
    } catch (e) {
        console.error("Failed to release Redlock", e);
    }
};