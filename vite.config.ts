/// <reference types="vitest/config" />
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const apiTarget = env.RESOLVEIQ_API_PROXY ?? "http://127.0.0.1:8000";
  return {
    plugins: [react(), tailwindcss()],
    server: {
      // IPv4 loopback: Vite's default "localhost" can bind IPv6 only (::1), so http://127.0.0.1:5173 was refused.
      host: "127.0.0.1",
      port: 5173,
      strictPort: true,
      // Dev: the browser calls /api on the Vite server, which forwards to the ResolveIQ FastAPI backend.
      proxy: { "/api": { target: apiTarget, changeOrigin: true } },
    },
    preview: { host: "127.0.0.1", port: 4173, proxy: { "/api": { target: apiTarget, changeOrigin: true } } },
    build: { sourcemap: true, chunkSizeWarningLimit: 800 },
    test: {
      environment: "jsdom",
      setupFiles: ["./src/test/setup.ts"],
      css: false,
    },
  };
});
