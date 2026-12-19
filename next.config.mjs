/** @type {import('next').NextConfig} */
const nextConfig = {
  /* config options here */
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
