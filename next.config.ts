import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  allowedDevOrigins: ["192.168.3.78"],
  partialPrefetching: true,
};

export default nextConfig;
