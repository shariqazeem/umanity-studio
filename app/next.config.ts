import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  distDir: process.env.NEXT_DIST_DIR || ".next",
  devIndicators: false,
  // Anchor ships CommonJS that breaks when bundled for server components; load it with Node's require instead.
  serverExternalPackages: ["@coral-xyz/anchor"],
  // The share image reads the bear's art from disk.
  outputFileTracingIncludes: { "/api/og/day": ["./public/days/og/**"] },
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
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
