import Redis from "ioredis";
import { ENV } from "../config/envConfig";
import { config } from "dotenv";
import { deleteAndUnsubscribeNotifcationOnDeleteAcc } from "./notificationHelper";
config();

const redisHost = !ENV.REDIS_HOST || ENV.REDIS_HOST === "localhost" ? "127.0.0.1" : ENV.REDIS_HOST;
const redisClient = new Redis({
    port: Number(ENV.REDIS_PORT) || 6379,
    host: redisHost,
    family: 4,
});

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
