interface EnvConfig {
    PORT: number;
    NODE_ENV: string;
    DATABASE_URL: string;

    JWT_ACCESS_SECRET: string;
    JWT_ACCESS_TIME: string;
    JWT_REFRESH_SECRET: string;
    JWT_REFRESH_TIME: string;

    REDIS_PORT: string;
    REDIS_HOST: string;
    REDIS_URL: string;
    REDIS_USERNAME: string;
    REDIS_PASSWORD: string;
    REDIS_TLS: string;
    REDIS_FAMILY: string;

    // Hosting: see backend/DEPLOY.md
    RUN_SCHEDULED_JOBS: string;
    TRUST_PROXY: string;
    LOG_FILES: string;

    API_KEY_ENC: string;
    API_KEY_DEC: string;
    API_ENCRYPT_VI_KEY: string;
    API_DECRYPT_VI_KEY: string;

    MAIL_URL: string;
    MAIL_TOKEN: string;

    WEB_URL: string;
    WEB_NAME: string;
    PLAYSTORE_URL: string;
    APPSTORE_URL: string;

    OTP_EXPIRY_TIME: string; // # 60000 milliseconds(ms) = 1 minute

    EMAIL_CLIENT: string;
    SMTP_HOST: string;
    SMTP_PORT: string;
    SMTP_USER: string;
    SMTP_PASS: string;
    SMTP_FROM_NAME: string;
    SMTP_FROM_EMAIL: string;


    AWS_S3_BUCKET: string;
    AWS_REGION: string;
    AWS_ACCESS_KEY_ID: string;
    AWS_SECRET_ACCESS_KEY: string;
    AWS_BASE_URL: string;

    FFMPEG_PATH: string;
    FFPROBE_PATH: string;
    AWS_REKOGNITION_SIMILARITY_THRESHOLD: string;

    QR_HMAC_SECRET: string;

    SMS_CLIENT: string;

    TWILIO_ACCOUNT_SID: string;
    TWILIO_AUTH_TOKEN: string;
    TWILIO_PHONE_NUMBER: string;
    TWILIO_SENDGRID_API_KEY: string;
    TWILIO_FROM_EMAIL: string;
    TWILIO_REPLY_TO: string;

    CONCEPT_SMS_API_URL: string;
    CONCEPT_SMS_API_KEY: string;
    CONCEPT_SMS_CLIENT_ID: string;
    CONCEPT_SMS_USERNAME: string;
    CONCEPT_SMS_PASSWORD: string;
    CONCEPT_SMS_SENDER_ID: string;
    CONCEPT_SMS_COUNTRY_ID: string;
}

const getEnv = <T extends keyof EnvConfig>(key: T): EnvConfig[T] => {
    const value = process.env[key];

    switch (key) {
        case "PORT":
            return parseInt(value as string, 10) as EnvConfig[T];
        default:
            return value as EnvConfig[T];
    }
};

export const ENV = new Proxy<EnvConfig>({} as EnvConfig, {
    get: (_, key: keyof EnvConfig) => getEnv(key),
});
