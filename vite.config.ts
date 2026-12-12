import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3003,
    proxy: {
      // Same backend as the admin app (see backend/.env PORT)
      '/api': {
        target: 'http://localhost:3005',
        changeOrigin: true,
        // The browser only talks to this dev server, so the request is same-origin. Drop the Origin
        // header so the backend's CORS allow-list doesn't block it (also when opened from a phone on the LAN).
        configure: (proxy) => {
          proxy.on('proxyReq', (proxyReq) => proxyReq.removeHeader('origin'))
        },
      },
    },
  },
})
