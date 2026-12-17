import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Uploaded files (covers, photos, icons) are served from the public R2 bucket.
    remotePatterns: [{ protocol: "https", hostname: "*.r2.dev", pathname: "/public/**" }],
  },
};

export default nextConfig;
