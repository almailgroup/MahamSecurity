import Redis from "ioredis"
import { ENV } from "../config/envConfig";
import { config } from "dotenv";
import { deleteAndUnsubscribeNotifcationOnDeleteAcc } from "./notificationHelper";
config();

const redisClient = new Redis(Number(ENV.REDIS_PORT), ENV.REDIS_HOST)

export async function checkTokenInRedis(
  token: string,
  tokenKey: string
): Promise<boolean> {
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
    await deleteAndUnsubscribeNotifcationOnDeleteAcc(userId)
  } catch (err) {
    console.error(`Failed to invalidate tokens for user ${userId}:`, err);
  }
};


export default redisClient
