/** @type {import("next").NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  images: {
    unoptimized: true,
    domains: [
      "localhost",
      "security-saas.elaunchinfotech.in",
      "elaunchinfotech.in",
    ],
  },

  async headers() {
    if (process.env.NEXT_PUBLIC_ENV === "development") {
      return [];
    }
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "X-DNS-Prefetch-Control",
            value: "on",
          },
          {
            key: "X-XSS-Protection",
            value: "1; mode=block",
          },
          // {  
          //   key: "X-Frame-Options",
          //   value: "DENY",
          // },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value:
              "camera=(), microphone=(), geolocation=(), interest-cohort=()",
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
          {
            key: "X-Download-Options",
            value: "noopen",
          },
          {
            key: "X-Permitted-Cross-Domain-Policies",
            value: "none",
          },
          {
            key: "Cross-Origin-Embedder-Policy",
            value: "require-corp",
          },
          {
            key: "Cross-Origin-Opener-Policy",
            value: "same-origin",
          },
          {
            key: "Cross-Origin-Resource-Policy",
            value: "same-origin",
          },
        ],
      },
      {
        // Apply Content-Security-Policy to all routes
        source: "/:path*",
        headers: [
          {
            key: "Content-Security-Policy",
            value: `
              default-src 'self';
              script-src 'self' 'unsafe-inline' 'unsafe-eval' https://www.openstreetmap.org https://maps.googleapis.com https://maps.gstatic.com;
              style-src 'self' 'unsafe-inline' https://www.openstreetmap.org https://fonts.googleapis.com https://maps.googleapis.com;
              img-src 'self' data: https: blob: https://maps.googleapis.com https://maps.gstatic.com https://streetviewpixels-pa.googleapis.com https://geo0.ggpht.com https://geo1.ggpht.com https://geo2.ggpht.com https://geo3.ggpht.com ${process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL || ""};
              font-src 'self' https://fonts.gstatic.com;
              connect-src 'self' https://www.openstreetmap.org https://maps.googleapis.com ${process.env.NEXT_PUBLIC_API_BASE_URL || ""} ${process.env.NEXT_PUBLIC_SOCKET_URL || ""} blob:;
              frame-src 'self' https://www.openstreetmap.org https://maps.google.com/maps https://maps.google.com https://www.google.com;
              frame-ancestors 'none';
              form-action 'self';
              base-uri 'self';
              object-src 'none';
              media-src 'self' blob:;
              worker-src 'self' blob:;
              upgrade-insecure-requests;
            `
              .replace(/\n/g, "")
              .replace(/\s{2,}/g, " ")
              .trim(),
          },
        ],
      },
      //   {
      //     source: "/api/:path*",
      //     headers: [
      //       {
      //         key: "Access-Control-Allow-Origin",
      //         value: process.env.NEXT_PUBLIC_ALLOWED_ORIGINS || "*",
      //       },
      //       {
      //         key: "Access-Control-Allow-Methods",
      //         value: "GET, POST, PUT, DELETE, OPTIONS",
      //       },
      //       {
      //         key: "Access-Control-Allow-Headers",
      //         value: "Content-Type, Authorization",
      //       },
      //       {
      //         key: "Access-Control-Allow-Credentials",
      //         value: "true",
      //       },
      //     ],
      //   },
    ];
  },
};

export default nextConfig;
