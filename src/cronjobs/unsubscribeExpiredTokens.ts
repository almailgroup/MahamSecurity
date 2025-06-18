import Redis from "ioredis";
import { ENV } from "../utils/config/envConfig";
import { verifyJwtToken } from "../middlewares/jwtAuth";
import { deleteAndUnsubscribeNotifcation } from "../utils/helper/notificationHelper";
import cron from "node-cron";

const redisClient = new Redis(Number(ENV.REDIS_PORT), ENV.REDIS_HOST);

const unsubscribeExpiredTokens = async () => {
  try {
    // Get all keys (user IDs)
    const userIds = await redisClient.keys("*");
    
    for (const userId of userIds) {
      // Get all tokens for the user
      const storedTokens = await redisClient.lrange(userId, 0, -1);

      for (const stored of storedTokens) {
        const { accessToken } = JSON.parse(stored);
        try {
          // Verify token (will throw if expired/invalid)
          verifyJwtToken(accessToken);
        } catch (err: any) {
          // If token invalid/expired, decode it manually
          let decoded: any;
          try {
            decoded = JSON.parse(
              Buffer.from(accessToken.split(".")[1], "base64").toString("utf-8")
            );
          } catch (decodeErr) {
            continue; // Skip if not decodable
          }
          const deviceId = decoded?.deviceId;
          if (deviceId)  await deleteAndUnsubscribeNotifcation(userId,deviceId)

          // Remove this token from Redis list
          await redisClient.lrem(userId, 1, stored);
        }
      }
    }

    console.log("Expired token cleanup completed.");
  } catch (error) {
    console.error("Error in unsubscribeExpiredTokens cron:", error);
  }
};


// Initialize cron job to run at UTC midnight
export const initializeUnsubscribeExpiredTokensCron = () => {
  // Run at 00:00 UTC
  cron.schedule(
    "0 0 * * *",
    () => {
      unsubscribeExpiredTokens();
    },
    {
      scheduled: true,
      timezone: "UTC", // Explicitly set to UTC
    }
  );
  console.log("Unsubscribe Expired Tokens cron job initialized to run at UTC midnight");
};