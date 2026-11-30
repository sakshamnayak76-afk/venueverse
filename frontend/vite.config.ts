import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// During development, any request to /api is forwarded to the FastAPI backend.
// Locally the backend runs on localhost:8000; inside Docker it is the "backend" service.
const apiTarget = process.env.VITE_API_PROXY ?? 'http://localhost:8000'

export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 5173,
    proxy: { '/api': { target: apiTarget, changeOrigin: true } },
  },
})
