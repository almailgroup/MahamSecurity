import helmet from "helmet";
import { Express } from "express";
import { HelmetOptions } from "helmet";
import { ENV } from "./config/envConfig";

export function applySecurityHeaders(app: Express): void {
    const isProduction = ENV.NODE_ENV !== "development";
    const frontendUrl = ENV.WEB_URL;
    console.log(isProduction);
    console.log(frontendUrl);

    const helmetOptions: HelmetOptions = {
        contentSecurityPolicy: {
            useDefaults: true,
            directives: {
                "default-src": ["'self'", frontendUrl],
                "script-src": ["'self'", "'unsafe-inline'", "'unsafe-eval'", frontendUrl],
                "img-src": ["'self'", "data:", frontendUrl],
                "connect-src": ["'self'", frontendUrl],
                "object-src": ["'none'"],
            },
        },
        referrerPolicy: { policy: "no-referrer" },
        frameguard: { action: "deny" },
        hidePoweredBy: true,
        noSniff: true,
        ieNoOpen: true,
        xssFilter: true,
        dnsPrefetchControl: { allow: false },
        permittedCrossDomainPolicies: { permittedPolicies: "none" },
        hsts: isProduction
            ? {
                maxAge: 1576800000, // 50 years
                includeSubDomains: true,
                preload: true,
            }
            : false,
    };

    app.use(helmet(helmetOptions));
    app.use((req, res, next) => {
        res.setHeader("Access-Control-Allow-Origin", frontendUrl);
        res.setHeader("Access-Control-Allow-Credentials", "true");
        res.setHeader("Cross-Origin-Embedder-Policy", "credentialless");
        res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
        res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
        res.setHeader("Origin-Agent-Cluster", "?1");
        res.setHeader("X-Download-Options", "noopen");
        res.removeHeader("X-Powered-By");
        next();
    });
}
