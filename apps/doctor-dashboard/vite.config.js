import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    VitePWA({ 
      registerType: 'autoUpdate',
      devOptions: { enabled: true },
      manifest: {
        name: 'PHMDS Dashboard',
        short_name: 'PHMDS',
        theme_color: '#0f172a',
        icons: [] // would normally have icons here
      }
    })
  ],
})
