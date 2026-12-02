import type { NextConfig } from "next";

const config: NextConfig = {
  devIndicators: false,
  experimental: { serverActions: { bodySizeLimit: "2mb" } },
};

export default config;
