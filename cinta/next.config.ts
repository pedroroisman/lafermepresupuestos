import type { NextConfig } from "next";

// Cache Components queda apagado por ahora: casi todas las pantallas dependen
// de la sesión del usuario. Se puede activar más adelante, pantalla por pantalla.
const nextConfig: NextConfig = {
  images: {
    remotePatterns: [{ protocol: "https", hostname: "*.public.blob.vercel-storage.com" }],
  },
};

export default nextConfig;
