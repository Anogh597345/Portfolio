import { cloudflare } from '@cloudflare/vite-plugin'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// The Cloudflare plugin builds the Worker for deploys. During local `vite dev`
// it is skipped, so the 3D portfolio runs on a plain Vite server.
export default defineConfig(({ command }) => ({
  plugins: [react(), tailwindcss(), ...(command === 'build' ? [cloudflare()] : [])],
  server: { host: '127.0.0.1', port: 5360, strictPort: false },
  preview: { host: '127.0.0.1', port: 5360, strictPort: false },
  build: {
    // The single lazy-loaded WebGL Scene chunk intentionally carries Three.js + postprocessing.
    chunkSizeWarningLimit: 1500,
  },
}))
