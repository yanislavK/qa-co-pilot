import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Allow large session payloads from the extension
  experimental: {
    serverActions: {
      bodySizeLimit: '10mb',
    },
  },
};

export default nextConfig;
