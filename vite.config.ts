import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    // Don't watch Rust build artifacts; cargo writes into src-tauri/target concurrently,
    // which races Vite's file watcher (EBUSY on Windows).
    watch: { ignored: ["**/src-tauri/**", "**/node_modules/**"] },
  },
  optimizeDeps: { entries: ["index.html"] },
  envPrefix: ["VITE_"],
  build: { target: ["es2021", "chrome105", "safari13"] },
});
