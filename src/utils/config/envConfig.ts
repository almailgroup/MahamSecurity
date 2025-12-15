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
