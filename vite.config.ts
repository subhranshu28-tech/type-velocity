import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base './' keeps the built app portable (file://, subfolders, static hosts).
export default defineConfig({
  base: './',
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://127.0.0.1:8080',
    },
  },
  build: {
    target: 'es2020',
    cssCodeSplit: false,
  },
})
