interface RateLimitConfig {
  [apiName: string]: {
    messageKey: string;
    windowMs: number;
    limit: number;
  };
}

const rateLimitConfig: RateLimitConfig = {
  default: {
    messageKey: "rate_limit.too_many_requests",
    windowMs: 1 * 60 * 60 * 1000, // 1 hour
    limit: 5,
  },
  forgotPassword: {
    messageKey: "rate_limit.too_many_requests",
    windowMs: 1 * 60 * 60 * 1000, // 1 hour
    limit: 5,
  },
  resendOtp: {
    messageKey: "rate_limit.too_many_requests",
    windowMs: 1 * 60 * 60 * 1000, // 1 hour
    limit: 5,
  },
  verifyOldCreds: {
    messageKey: "rate_limit.too_many_requests",
    windowMs: 1 * 60 * 60 * 1000, // 1 hour
    limit: 5,
  },
  verifyNewCreds: {
    messageKey: "rate_limit.too_many_requests",
    windowMs: 1 * 60 * 60 * 1000, // 1 hour
    limit: 5,
  },
};

export default rateLimitConfig;
