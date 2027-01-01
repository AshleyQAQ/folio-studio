import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Vinext inspects multipart requests before dispatching API routes. Match
  // the photo endpoint's 20 MB original + 4 MB preview + multipart overhead.
  experimental: {serverActions: {bodySizeLimit: '25mb'}},
};

export default nextConfig;
