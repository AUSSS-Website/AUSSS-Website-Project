import { defineConfig } from 'vite'
import { configDefaults } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  // Only the HEIC worker imports this, so the dev server would find it at the
  // first HEIC photo and reload the page in the middle of the upload.
  optimizeDeps: { include: ['libheif-js/libheif/libheif.js'] },
  // .claude/ holds third-party skills that ship their own Bun tests; they are
  // not this site's tests and do not run under Vitest.
  test: {
    exclude: [...configDefaults.exclude, '.claude/**'],
  },
  // Bind to the LAN IP and allow temporary demo tunnels, but keep Vite's
  // Host-header check on (a bare `allowedHosts: true` disables it, opening a
  // DNS-rebinding path to the dev server). Scope it to localhost + the tunnel
  // providers we actually use; add more hosts here if you switch providers.
  server: {
    host: true,
    allowedHosts: ['localhost', '.trycloudflare.com', '.loca.lt', '.ngrok-free.app'],
  },
  preview: {
    host: true,
    allowedHosts: ['localhost', '.trycloudflare.com', '.loca.lt', '.ngrok-free.app'],
  },
  build: {
    rollupOptions: {
      output: {
        // Pin React + router into their own chunk. They almost never change
        // between deploys, so the browser keeps them cached across releases
        // and only re-downloads the small app chunk.
        manualChunks(id) {
          if (
            id.includes('node_modules/react/') ||
            id.includes('node_modules/react-dom/') ||
            id.includes('node_modules/react-router') ||
            id.includes('node_modules/scheduler/')
          ) {
            return 'vendor-react'
          }
          // Portal-only vendors. Split so the public site never downloads
          // them and the portal chunk stays small when only app code changes.
          // Two chunks, not one: the exchange exam's pages (src/exam) use the
          // database client and nothing of react-query, so a student's phone
          // downloads the first and never the second.
          if (id.includes('node_modules/@supabase/')) return 'vendor-supabase'
          if (id.includes('node_modules/@tanstack/')) return 'vendor-query'
        },
      },
    },
  },
})
