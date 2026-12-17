import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Old addresses from before the site was trimmed to the homepage + admin.
  async redirects() {
    return ["/sample", "/testimonials", "/teachers/:path*", "/register", "/become-a-teacher"].map(
      (source) => ({ source, destination: "/", permanent: true }),
    );
  },
};

export default nextConfig;
