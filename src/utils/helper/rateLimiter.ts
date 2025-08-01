import rateLimit from "express-rate-limit";
import RedisStore from "rate-limit-redis";
import { Request } from "express";
import Redis from "ioredis";

const client: any = new Redis();

interface RateLimitOptions {
  windowMs?: number;
  max?: number;
  message?: string;
  keyPrefix?: string;
}

export const createRateLimiter = ({
  windowMs = 24 * 60 * 60 * 1000, // 24 hours
  max = 5000,
  message = "Rate limit exceeded. Please try again later.",
  keyPrefix = "rate_limit",
}: RateLimitOptions = {}) => {
  return rateLimit({
    windowMs,
    max,
    legacyHeaders: false,
    standardHeaders: true,
    message: { success: false, message },

    keyGenerator: (req: Request) => {
      const ip = req.ip;
      const userId = (req as any)?.user?._id?.toString(); // May be undefined
      const key = userId ? `${userId}_${ip}` : `anon_${ip}`;
      console.log("RateLimiter key:", key);
      return key;
    },

    store: new RedisStore({
      prefix: keyPrefix,
      sendCommand: (command: string, ...args: string[]) =>
        client.send_command(command, ...args),
    }),
  });
};
