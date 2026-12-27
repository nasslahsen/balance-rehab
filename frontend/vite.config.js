import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const apiTarget = process.env.BALANCEREHAB_API_URL ?? "http://127.0.0.1:8010";
const proxy = { "/api": apiTarget };

export default defineConfig({
  plugins: [react()],
  server: { host: "127.0.0.1", port: 5173, strictPort: true, proxy },
  preview: { host: "127.0.0.1", port: 4173, proxy },
  // The only chunk above Vite's 500 kB default is the offline demo snapshot, loaded only without a server.
  build: { chunkSizeWarningLimit: 1100 },
  test: { environment: "jsdom", setupFiles: ["./src/test/setup.js"], restoreMocks: true, testTimeout: 15_000 },
});
