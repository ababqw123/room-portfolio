import type { NextConfig } from "next";

// Static export for Vercel/any static host. cacheComponents/partialPrefetching are unsupported with export (see node_modules/next/dist/docs/app/guides/static-exports.md).
const nextConfig: NextConfig = {
  output: "export",
  images: { unoptimized: true },
  // GitHub Pages serves the site under /<repo>; the deploy workflow sets this (empty locally).
  basePath: process.env.NEXT_PUBLIC_BASE_PATH || undefined,
};

export default nextConfig;
