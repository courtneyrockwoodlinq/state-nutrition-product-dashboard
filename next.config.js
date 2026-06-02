/** @type {import('next').NextConfig} */
const nextConfig = {
  // Cache the dashboard HTML at the edge for fast loads
  async headers() {
    return [
      {
        source: '/dashboard.html',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=0, must-revalidate' },
        ],
      },
    ];
  },
};

module.exports = nextConfig;
