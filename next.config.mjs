/** @type {import("next").NextConfig} */
const nextConfig = {
    images: {
        domains: ["localhost"],
    },
    output: "standalone",
    reactStrictMode: false,
    eslint: {
        ignoreDuringBuilds: true,
    },
};

export default nextConfig;

