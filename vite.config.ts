import { sveltekit } from "@sveltejs/kit/vite";
import { vite as vidstack } from "vidstack/plugins";
import { enhancedImages } from "@sveltejs/enhanced-img";
import adapter from "@sveltejs/adapter-static";
import { vitePreprocess } from "@sveltejs/vite-plugin-svelte";
import { defineConfig } from "vite";
const host = process.env.TAURI_DEV_HOST;

export default defineConfig({
  plugins: [
    sveltekit({
      // Consult https://kit.svelte.dev/docs/integrations#preprocessors
      // for more information about preprocessors
      preprocess: vitePreprocess(),
      adapter: adapter(),
      alias: {
        "@/*": "./src/*",
      },
      prerender: {
        entries: [
          "/",
          "/home",
          "/favorites",
          "/library",
          "/panels",
          "/browse",
          "/reader/0/0",
          "/reader/2/1",
          "/reader/4/2",
          "/player/0/0",
          "/player/2/1",
          "/player/4/2",
        ],
      },
    }),
    vidstack({ include: /player\// }),
    enhancedImages(),
  ],
  server: {
    host: host || false,
    strictPort: true,
    port: 5174,
    hmr: {
      protocol: "ws",
      port: 5174,
    },
  },
  envPrefix: ["VITE_", "TAURI_"],
  build: {
    // Tauri uses Chromium on Windows and WebKit on macOS and Linux
    target:
      process.env.TAURI_ENV_PLATFORM == "windows" ? "chrome105" : "safari13",
    minify: !process.env.TAURI_ENV_DEBUG ? "esbuild" : false,
    sourcemap: !!process.env.TAURI_ENV_DEBUG,
  },
});
