import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

// https://vite.dev/config/
export default defineConfig({
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: "serve",
  },
  build: {
    // Inside the Python package, so the wheel ships the frontend (see backend/README.md)
    outDir: "../backend/src/trecorder/static",
    emptyOutDir: true,
  },
  server: {
    // The FastAPI backend (see backend/README.md)
    proxy: {
      // Keep the Host header, so it matches Origin for the backend's same-origin check
      "/api": { target: "http://localhost:8000", changeOrigin: false },
    },
  },
  plugins: [
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["favicon.svg", "apple-touch-icon.png"],
      workbox: {
        // Served by FastAPI on the same origin, not part of the app shell
        navigateFallbackDenylist: [/^\/api\//, /^\/docs/, /^\/redoc/, /^\/openapi\.json/],
      },
      manifest: {
        name: "Recorder",
        short_name: "Recorder",
        description: "Record your microphone and system audio",
        theme_color: "#6366f1",
        background_color: "#6366f1",
        display: "standalone",
        // Reuse the open window instead of spawning a new one
        launch_handler: { client_mode: "focus-existing" },
        icons: [
          { src: "pwa-192x192.png", sizes: "192x192", type: "image/png" },
          { src: "pwa-512x512.png", sizes: "512x512", type: "image/png" },
          {
            src: "pwa-512x512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },
    }),
  ],
});
