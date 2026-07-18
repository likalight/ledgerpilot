import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // pdf-parse bundles a pdfjs build that must stay external to the server bundle
  serverExternalPackages: ["pdf-parse"],
};

export default nextConfig;
