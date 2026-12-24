import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Pre-made recordings are named by a hash of sentence + voice, so a file never changes.
  async headers() {
    const forever = [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }];
    return [{ source: "/voice/:file*", headers: forever }, { source: "/matsuri/:file*", headers: forever }];
  },
};

export default nextConfig;
