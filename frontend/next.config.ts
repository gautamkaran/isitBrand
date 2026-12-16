import type { NextConfig } from "next";

// Browser calls stay same-origin under /api/v1 and are proxied to the Express
// API. Set API_BASE_URL when the backend runs somewhere other than localhost.
const apiBaseUrl = (process.env.API_BASE_URL ?? "http://localhost:4000").replace(
  /\/+$/,
  "",
);

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  async rewrites() {
    return [
      {
        source: "/api/v1/:path*",
        destination: `${apiBaseUrl}/api/v1/:path*`,
      },
    ];
  },
};

export default nextConfig;
