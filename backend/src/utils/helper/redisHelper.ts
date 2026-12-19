import Redis from "ioredis";
import { config } from "dotenv";
import { deleteAndUnsubscribeNotifcationOnDeleteAcc } from "./notificationHelper";
import { buildRedisConnection } from "./redisConnection";
config();

// REDIS_URL (redis:// or rediss://, as managed Redis services give it) wins; otherwise
// REDIS_HOST + REDIS_PORT, with optional REDIS_USERNAME, REDIS_PASSWORD and REDIS_TLS.
const redisConnection = buildRedisConnection(process.env);
const redisClient = redisConnection.url
    ? new Redis(redisConnection.url, redisConnection.options)
    : new Redis(redisConnection.options);

let lastRedisErrorLogAt = 0;
redisClient.on("error", (error: Error) => {
    const now = Date.now();
    if (now - lastRedisErrorLogAt < 60_000) return;
    lastRedisErrorLogAt = now;
    console.error(`Redis connection error: ${error.message}`);
});

export async function checkTokenInRedis(token: string, tokenKey: string): Promise<boolean> {
  try {
    const redisData = await redisClient.lrange(String(tokenKey), 0, -1);
    const tokenExists = redisData.some((entry) => {
      const parsed = JSON.parse(entry);
      return parsed.accessToken === token;
    });
    return tokenExists;
  } catch {
    return false;
  }
}

export const invalidateAllUserTokens = async (userId: string) => {
  try {
    await redisClient.del(String(userId)); // Delete all tokens for user
    await deleteAndUnsubscribeNotifcationOnDeleteAcc(userId);
  } catch (err) {
    console.error(`Failed to invalidate tokens for user ${userId}:`, err);
  }
};

export const safeDecrement = async (key: string): Promise<number> => {
  if (!key) return 0;

  const exists = await redisClient.exists(key);
  if (!exists) return 0;

  const newValue = await redisClient.decr(key);

  if (newValue < 0) {
    await redisClient.set(key, 0);
    return 0;
  }

  return newValue;
};

export default redisClient;
