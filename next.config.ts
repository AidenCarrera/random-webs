import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: process.env.ALLOWED_DEV_ORIGINS?.split(","),
  reactCompiler: {
    environment: {
      // Effects, animation loops, and audio rely on the hooks we kept by hand.
      enablePreserveExistingMemoizationGuarantees: true,
    },
  },
};

export default nextConfig;
