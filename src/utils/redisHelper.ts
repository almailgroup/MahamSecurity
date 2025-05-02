import Redis from "ioredis"
import { ENV } from "./envConfig";

const redisClient = new Redis(Number(ENV.REDIS_PORT), ENV.REDIS_HOST)

export default redisClient
