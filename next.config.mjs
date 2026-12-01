/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Tidak ada lagi `ignoreBuildErrors` / `ignoreDuringBuilds`: build gagal bila ada error TypeScript atau ESLint.
};
export default nextConfig;
