import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// During development, any request to /api is forwarded to the FastAPI backend.
// Locally the backend runs on localhost:8000; inside Docker it is the "backend" service.
const apiTarget = process.env.VITE_API_PROXY ?? 'http://localhost:8000'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: true,
    port: 5173,
    proxy: { '/api': { target: apiTarget, changeOrigin: true } },
  },
  // three.js makes the 3D chunk about 1 MB (about 270 kB gzipped). It loads only on event pages.
  build: { chunkSizeWarningLimit: 1200 },
  test: { environment: 'node' },
})
