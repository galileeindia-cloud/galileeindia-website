import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      // games.galileeindia.com is an easy-to-say address for the live quiz.
      {
        source: "/:path*",
        has: [{ type: "host", value: "games.galileeindia.com" }],
        destination: "https://galileeindia.com/games",
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
