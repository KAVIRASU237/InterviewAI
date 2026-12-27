/** @type {import('next').NextConfig} */
const nextConfig = {
  allowedDevOrigins: ["127.0.0.1"],
  serverExternalPackages: [
    "pdf-parse",
    "ws",
    "bufferutil",
    "utf-8-validate",
  ],
  experimental: {
    // Applied as part of the Next.js 16.4.0 → 16.5.3 security upgrade.
    agentUpgrade: "security",
  },
};

export default nextConfig;
