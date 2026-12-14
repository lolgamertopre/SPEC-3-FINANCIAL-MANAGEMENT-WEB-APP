import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { financialApiPlugin } from './api/vitePlugin.js'

// https://vite.dev/config/
const config = {
  plugins: [
    financialApiPlugin(),
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'icon-192.svg', 'icon-512.svg', 'pwa-192x192.png', 'pwa-512x512.png'],
      manifest: {
        name: 'Pocketwise - Expense & Financial Tracker',
        short_name: 'Pocketwise',
        description: 'Lightweight, offline-first expense tracking and budget management app optimized for mobile devices.',
        theme_color: '#4F46E5',
        background_color: '#F0F2F8',
        display: 'standalone',
        icons: [
          {
            src: '/pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any maskable'
          },
          {
            src: '/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable'
          },
          {
            src: '/icon-192.svg',
            sizes: '192x192',
            type: 'image/svg+xml',
            purpose: 'any maskable'
          },
          {
            src: '/icon-512.svg',
            sizes: '512x512',
            type: 'image/svg+xml',
            purpose: 'any maskable'
          }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,json}'],
      }
    })
  ],
  server: {
    port: 5173,
    host: true,
    allowedHosts: true
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  for (const key of ['GMAIL_USER', 'GMAIL_APP_PASSWORD']) {
    if (!process.env[key] && env[key]) process.env[key] = env[key]
  }
  return config
})
