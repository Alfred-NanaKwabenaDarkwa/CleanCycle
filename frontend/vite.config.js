import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // Serves index.html for all paths so client-side routing works (/pwa, /admin, etc.)
    historyApiFallback: true,
  },
})
