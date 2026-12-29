import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  // The same address as development, so Google sign-in works in both
  preview: { port: 5173 },
  server: {
    port: 5173,
    open: true,
  },
})
