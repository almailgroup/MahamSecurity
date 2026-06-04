/** @type {import("next").NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  productionBrowserSourceMaps: false,
  webpack: (config, { dev }) => {
    if (!dev) {
      config.devtool = false;
    }
    return config;
  },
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
          {
            key: "X-Frame-Options",
            value: "DENY",
          },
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
          // {
          //   key: "Cross-Origin-Embedder-Policy",
          //   value: "require-corp",
          // },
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
              script-src 'self' 'unsafe-inline' 'unsafe-eval' https://static.cloudflareinsights.com *.google.com *.googleapis.com *.gstatic.com maps.googleapis.com;
              style-src 'self' 'unsafe-inline' *.googleapis.com *.gstatic.com;
              img-src 'self' data: blob: https://cdnjs.cloudflare.com https://unpkg.com https://*.tile.openstreetmap.org *.google.com *.googleapis.com *.gstatic.com *.ggpht.com maps.gstatic.com csi.gstatic.com https://*.s3.amazonaws.com https://*.s3.eu-west-2.amazonaws.com ${process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL || ""};
              font-src 'self' data: *.gstatic.com;
              connect-src 'self' https://cloudflareinsights.com https://*.cloudflareinsights.com https://nominatim.openstreetmap.org *.google.com *.googleapis.com maps.googleapis.com https://*.s3.amazonaws.com https://*.s3.eu-west-2.amazonaws.com ${process.env.NEXT_PUBLIC_API_BASE_URL || ""} ${process.env.NEXT_PUBLIC_SOCKET_URL || ""} ${process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL || ""} blob:;
              frame-src 'self' *.google.com maps.google.com www.google.com/maps;
              child-src 'self' *.google.com;
              form-action 'self';
              base-uri 'self';
              object-src 'none';
              media-src 'self' blob: ${process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL || ""};
              worker-src 'self' blob:;
              report-uri https://your-domain.com/csp-report;
            `
              .replace(/\s+/g, " ")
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
