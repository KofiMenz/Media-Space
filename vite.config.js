import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    allowedHosts: ['.trycloudflare.com', '.loca.lt'],
    proxy: {
      '/api': 'http://localhost:4000',
    },
  },
})
