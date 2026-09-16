import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    // IPv4 for the same reason the proxy targets below pin it: left to
    // "localhost" Vite binds ::1 alone, and a tunnel dialling 127.0.0.1
    // finds nothing listening.
    host: '127.0.0.1',
    // Vite rejects any request whose Host header it does not recognise, which
    // is every request arriving through a tunnel. Naming the tunnel domains
    // lets the phone in without opening the dev server to arbitrary hosts.
    allowedHosts: ['.trycloudflare.com', '.ngrok-free.app', '.loca.lt'],
    proxy: {
      // Everything the server owns: REST, SSE progress, and generated media.
      //
      // 127.0.0.1, never "localhost": Node resolves localhost to ::1 first, so
      // an unrelated IPv6 listener on the same port silently steals every
      // proxied request. Pinning IPv4 matches how the API server binds.
      '/api': { target: 'http://127.0.0.1:8788', changeOrigin: true },
      '/media': { target: 'http://127.0.0.1:8788', changeOrigin: true },
    },
  },
});
