import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  // For prerendered pages `next start` sends `stale-while-revalidate`, which the
  // browser also obeys: after saving a score it answered the router's requests
  // from its HTTP cache, with the data from before the save.
  async headers() {
    return [
      {
        source: "/:path*",
        has: [{ type: "header", key: "rsc" }],
        headers: [
          { key: "Cache-Control", value: "public, max-age=0, must-revalidate" },
        ],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
