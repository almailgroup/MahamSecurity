import Redis from "ioredis"
import { ENV } from "../config/envConfig";
import { config } from "dotenv";
config();

const redisClient = new Redis(Number(ENV.REDIS_PORT), ENV.REDIS_HOST)

export async function checkTokenInRedis(
  token: string,
  tokenKey: string
): Promise<boolean> {
  console.log({ tokenKey });
  try {
    const redisData = await redisClient.lrange(String(tokenKey), 0, -1);
    console.log(redisData);

    const tokenExists = redisData.some((entry) => {
      const parsed = JSON.parse(entry);
      return parsed.accessToken === token;
    });
    return tokenExists;
  } catch {
    return false;
  }
}

export default redisClient
