import type { NextConfig } from "next";

const wordpress = new URL(process.env.WORDPRESS_URL || "http://localhost:8080");
const isLocal = ["localhost", "127.0.0.1", "wordpress"].includes(wordpress.hostname);

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Lets phones/tablets on your network (and cloudflared tunnels) use the dev server.
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", "172.*.*.*", "*.trycloudflare.com"],
  // Lets cart/checkout buttons work when the site is shared through a cloudflared link.
  experimental: {
    serverActions: { allowedOrigins: ["*.trycloudflare.com"] },
  },
  images: {
    // Product images are served from the WordPress media library.
    remotePatterns: [
      {
        protocol: wordpress.protocol.replace(":", "") as "http" | "https",
        hostname: wordpress.hostname,
        port: wordpress.port,
        pathname: "/**",
      },
      // Add your CDN here if WordPress media is offloaded (e.g. S3/CloudFront).
    ],
    // Local development only: Next.js blocks optimizing images from private IPs by default.
    dangerouslyAllowLocalIP: isLocal,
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
