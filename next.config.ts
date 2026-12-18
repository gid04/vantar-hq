import type { NextConfig } from "next";

// Private, fully per-request dashboard: everything depends on the signed-in session,
// so Cache Components / prerendering are off.
const nextConfig: NextConfig = {
  async redirects() {
    return [{ source: "/keys", destination: "/connections", permanent: true }];
  },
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
