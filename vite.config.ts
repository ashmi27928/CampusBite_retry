import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

/** The picture in link previews. WhatsApp needs its full address, so it is left out until VITE_SITE_URL is set. */
const linkPreview = (site: string | undefined) => ({
  name: 'link-preview',
  transformIndexHtml: () => site ? [
    { tag: 'meta', attrs: { property: 'og:url', content: site } },
    { tag: 'meta', attrs: { property: 'og:image', content: new URL('/og.jpg', site).href } },
    { tag: 'meta', attrs: { property: 'og:image:width', content: '1200' } },
    { tag: 'meta', attrs: { property: 'og:image:height', content: '630' } },
    { tag: 'meta', attrs: { property: 'og:image:alt', content: 'Nomu. Order for 1:00. Walk in at 1:00.' } },
    { tag: 'meta', attrs: { name: 'twitter:card', content: 'summary_large_image' } },
  ] : [],
})

export default defineConfig(({ mode }) => ({
  plugins: [react(), linkPreview(loadEnv(mode, import.meta.dirname).VITE_SITE_URL)],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  // iPhones that stopped at iOS 15 are still in use
  build: { target: ['es2021', 'safari15.4', 'chrome100', 'firefox100'] },
  // The same address as development, so Google sign-in works in both
  preview: { port: 5173 },
  server: {
    port: 5173,
    open: true,
  },
}))
