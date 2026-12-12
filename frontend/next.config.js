/* eslint-disable @typescript-eslint/no-require-imports */
const os = require('os');

/** @type {import('next').NextConfig} */
const backendOrigin =
  process.env.API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  'http://127.0.0.1:8080';

const localIpv4Hosts = Object.values(os.networkInterfaces())
  .flat()
  .filter((iface) => iface && iface.family === 'IPv4' && iface.address)
  .map((iface) => iface.address);

const envDevOrigins = (process.env.ALLOWED_DEV_ORIGINS || '')
  .split(',')
  .map((item) => item.trim())
  .filter(Boolean);

const allowedDevOrigins = Array.from(
  new Set(['localhost', '127.0.0.1', ...localIpv4Hosts, ...envDevOrigins]),
);

const nextConfig = {
  output: 'standalone',
  allowedDevOrigins,
  experimental: {
    proxyTimeout: 120_000,
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
    ],
  },
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: `${backendOrigin}/api/:path*`,
      },
      {
        source: '/uploads/:path*',
        destination: `${backendOrigin}/uploads/:path*`,
      },
    ];
  },
};

module.exports = nextConfig;
