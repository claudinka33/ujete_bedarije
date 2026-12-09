/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    formats: ['image/avif', 'image/webp'],
    minimumCacheTTL: 2678400, // 31 dni — slike v Blob imajo unikatne URL-je
    remotePatterns: [
      { protocol: 'https', hostname: '*.public.blob.vercel-storage.com' },
    ],
  },
  experimental: {
    // Disable Next 14 client-side Router Cache so admin sees fresh data
    // immediately after mutations (no more "must hard-refresh").
    staleTimes: {
      dynamic: 0,
      static: 0,
    },
  },
  // Admin strani nikoli v cache. Javne strani so ISR in se osvežijo ob vsaki
  // spremembi v CMS-ju (revalidatePublic).
  async headers() {
    return [
      {
        source: '/admin/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'no-store, no-cache, must-revalidate, max-age=0',
          },
        ],
      },
    ];
  },
};

export default nextConfig;
