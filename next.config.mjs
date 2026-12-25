/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Media uploads can be a few tens of MB; raise the server action / route body budget.
  experimental: {
    serverActions: {
      bodySizeLimit: "60mb",
    },
  },
};

export default nextConfig;
