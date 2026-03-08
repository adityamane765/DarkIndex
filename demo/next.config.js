/** @type {import('next').NextConfig} */
const nextConfig = {
  // starknet.js uses node built-ins; polyfill for browser
  webpack: (config) => {
    config.resolve.fallback = {
      ...config.resolve.fallback,
      fs: false,
      net: false,
      tls: false,
    };
    return config;
  },
};

module.exports = nextConfig;
