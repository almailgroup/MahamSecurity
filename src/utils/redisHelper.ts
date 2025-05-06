import Redis from "ioredis"
import { ENV } from "./envConfig";
import { config } from "dotenv";
config();

const redisClient = new Redis(Number(ENV.REDIS_PORT), ENV.REDIS_HOST)

export default redisClient
