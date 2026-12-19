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

        // Either REDIS_URL, or REDIS_HOST and REDIS_PORT (checked below).
        REDIS_URL: z.string().optional(),
        REDIS_PORT: z.string().optional(),
        REDIS_HOST: z.string().optional(),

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

    // Names only, never values: this line ends up in the host's logs.
    const problems = new Set<string>();
    if (!parsedEnv.success) {
        for (const issue of parsedEnv.error.issues) problems.add(String(issue.path[0] ?? "unknown"));
    }
    if (!process.env.REDIS_URL?.trim()) {
        if (!process.env.REDIS_HOST?.trim()) problems.add("REDIS_HOST (or REDIS_URL)");
        if (!process.env.REDIS_PORT?.trim()) problems.add("REDIS_PORT (or REDIS_URL)");
    }

    if (problems.size > 0) {
        console.error(`❌ Invalid environment variables. Missing or invalid: ${[...problems].join(", ")}`);
        process.exit(1);
    }
}
