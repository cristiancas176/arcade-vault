import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
];

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
    // `next dev` runs generateStaticParams in a child process that it ends with
    // process.exit(). On Windows with Node 24 that can trip a libuv assertion
    // (UV_HANDLE_CLOSING) while the Supabase connections close. A worker thread
    // does not exit the process. The build keeps using processes.
    workerThreads: process.env.NODE_ENV === "development",
  },
  cacheComponents: true,
  partialPrefetching: true,
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // For prerendered pages `next start` sends `stale-while-revalidate`, which
      // the browser also obeys: after saving a score it answered the router's
      // requests from its HTTP cache, with the data from before the save.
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
