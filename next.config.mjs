/** @type {import('next').NextConfig} */
const nextConfig = {
  // Allow local IP access to development assets and the HMR connection.
  allowedDevOrigins: ["192.168.56.1", "127.0.0.1"],
  distDir: process.env.PATAWI_TEST_BUILD === "true" ? ".next-feature-tests" : ".next",
  cacheComponents: true,
  partialPrefetching: true,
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
