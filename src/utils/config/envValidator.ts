import { z } from "zod";

export async function verifyEnv() {
    const envSchema = z.object({
        PORT: z.string().transform(Number),
        NODE_ENV: z.string(),
        DATABASE_URL: z.string().url(),

        JWT_ACCESS_SECRET: z.string().min(10),
        JWT_ACCESS_TIME: z.string(),
        JWT_REFRESH_SECRET: z.string().min(10),
        JWT_REFRESH_TIME: z.string(),

        REDIS_PORT: z.string().transform(Number),
        REDIS_HOST: z.string(),

        API_KEY_ENC: z.string(),
        API_KEY_DEC: z.string(),
        API_ENCRYPT_VI_KEY: z.string(),
        API_DECRYPT_VI_KEY: z.string(),

        MAIL_URL: z.string(),
        MAIL_TOKEN: z.string(),
        WEB_NAME: z.string(),
        APPSTORE_URL: z.string(),
        PLAYSTORE_URL: z.string(),

        WEB_URL: z.string(),

        AWS_REGION: z.string(),
        AWS_ACCESS_KEY_ID: z.string(),
        AWS_SECRET_ACCESS_KEY: z.string(),
        AWS_S3_BUCKET: z.string(),
        AWS_BASE_URL: z.string(),

        QR_HMAC_SECRET: z.string().min(16),
    });

    const parsedEnv = envSchema.safeParse(process.env);

    if (!parsedEnv.success) {
        console.error("❌ Invalid environment variables");
        process.exit(1);
    }
}
