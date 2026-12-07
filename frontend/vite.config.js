import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Single .env at the repo root; only VITE_* keys are exposed to the browser.
export default defineConfig({
  plugins: [react()],
  envDir: '..',
  server: { port: 3000, strictPort: true },
  preview: { port: 3000 },
  build: {
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined
          if (/@supabase/.test(id)) return 'supabase'
          if (/@tanstack/.test(id)) return 'query'
          if (/react-router|react-dom|[\/]react[\/]|scheduler/.test(id)) return 'react'
          return undefined
        },
      },
    },
  },
})
