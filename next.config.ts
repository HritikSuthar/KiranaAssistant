import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep bundle light for low-end Android devices
  poweredByHeader: false,
};

export default nextConfig;
