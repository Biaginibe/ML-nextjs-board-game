/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Configuração para TensorFlow.js funcionar corretamente
  webpack: (config) => {
    config.resolve.fallback = {
      ...config.resolve.fallback,
      fs: false,
      path: false,
    };
    return config;
  },
  // Permitir importação de JSON
  experimental: {
    serverComponentsExternalPackages: ['@tensorflow/tfjs'],
  },
};

module.exports = nextConfig;
