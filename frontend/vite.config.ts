import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

// https://vite.dev/config/
export default defineConfig({
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: "serve",
  },
  server: {
    // The FastAPI backend (see backend/README.md)
    proxy: { "/api": "http://localhost:8000" },
  },
  plugins: [
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["favicon.svg", "apple-touch-icon.png"],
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
