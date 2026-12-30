import { execFileSync } from 'node:child_process'
import { copyFileSync } from 'node:fs'
import path from 'node:path'
import { defineConfig } from 'vitepress'

const repo = 'https://github.com/ashmi27928/NOMU'
const pages = (list: [string, string][]) => list.map(([text, page]) => ({ text, link: `/${page}` }))

// Hosts often download only the newest commit, and then every page would claim it changed today
function hasFullHistory() {
  const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8', timeout: 60_000, stdio: ['ignore', 'pipe', 'ignore'] }).trim()
  try {
    if (git('rev-parse', '--is-shallow-repository') === 'true') git('fetch', '--unshallow', '--filter=blob:none')
    return git('rev-parse', '--is-shallow-repository') === 'false'
  } catch {
    return false // the pages then show no date
  }
}

export default defineConfig({
  title: 'Nomu Docs',
  description: 'Guides for ordering, running an outlet and managing Nomu',
  lang: 'en-IN',
  sitemap: { hostname: 'https://nomuapp.pages.dev/docs/' },
  base: '/docs/',
  outDir: '../dist/docs',
  cleanUrls: true,
  head: [['link', { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }]],
  // The site's security policy blocks inline scripts. This moves one into a file, and leaves out
  // the other, which only picks between showing Ctrl and the Mac key in the search box.
  metaChunk: true,
  lastUpdated: hasFullHistory(),
  markdown: {
    config: (md) => {
      md.renderer.rules.heading_close = (tokens, i) => `</${tokens[i].tag}>\n${tokens[i].tag === 'h1' ? '<PageMeta />\n' : ''}`
    },
  },
  // For "Copy as Markdown" and "View as Markdown". As .txt, because browsers may download .md files
  buildEnd: ({ pages, srcDir, outDir }) => pages.forEach((page) => copyFileSync(path.join(srcDir, page), path.join(outDir, page.replace(/md$/, 'txt')))),
  appearance: false,
  transformHtml: (html) => html.replace(/<script id="check-mac-os">.*?<\/script>/s, ''),
  themeConfig: {
    siteTitle: 'Nomu docs',
    logo: { src: '/logo.svg', alt: '' },
    search: { provider: 'local' },
    logoLink: { link: '/', target: '_self' }, // back to the app
    nav: [
      { text: 'Students', link: '/student-guide' },
      { text: 'Vendors', link: '/vendor-guide' },
      { text: 'Developers', link: '/architecture' },
      { text: 'What’s new', link: '/whats-new' },
    ],
    sidebar: [
      { text: 'Start', items: pages([['What is Nomu?', 'what-is-nomu'], ['Quick start', 'quick-start']]) },
      { text: 'Guides', items: pages([['Student guide', 'student-guide'], ['Install Nomu', 'install'], ['Vendor guide', 'vendor-guide'], ['Admin guide', 'admin-guide']]) },
      { text: 'Help', items: pages([['Common questions', 'faq'], ['Troubleshooting', 'troubleshooting'], ['Contact', 'contact'], ['Accessibility', 'accessibility'], ['What’s new', 'whats-new']]) },
      { text: 'Running Nomu', items: pages([['Set up and deploy', 'setup'], ['Launch checklist', 'launch-checklist']]) },
      {
        text: 'Developers',
        collapsed: false,
        items: pages([
          ['Architecture', 'architecture'], ['Database', 'database'], ['Order functions', 'order-functions'],
          ['Security model', 'security-model'], ['Run it locally', 'local-development'], ['Contributing', 'contributing'],
        ]),
      },
      {
        text: 'Policies',
        items: pages([['Terms', 'terms'], ['Privacy', 'privacy'], ['Refunds', 'refunds'], ['Security', 'security'], ['Photo credits', 'photo-credits']]),
      },
    ],
    socialLinks: [{ icon: 'github', link: repo }],
    // Read by theme/Layout.vue
    footerLinks: [
      { text: 'Use Nomu', items: [{ text: 'Open Nomu', link: '/', app: true }, ...pages([['Quick start', 'quick-start'], ['Install Nomu', 'install'], ['Student guide', 'student-guide']])] },
      { text: 'Run Nomu', items: pages([['Vendor guide', 'vendor-guide'], ['Admin guide', 'admin-guide'], ['Set up and deploy', 'setup'], ['Launch checklist', 'launch-checklist']]) },
      { text: 'Help', items: pages([['Common questions', 'faq'], ['Troubleshooting', 'troubleshooting'], ['Contact', 'contact'], ['Accessibility', 'accessibility']]) },
      { text: 'Developers', items: [{ text: 'GitHub', link: repo }, { text: 'Report an issue', link: `${repo}/issues/new/choose` }, ...pages([['Architecture', 'architecture'], ['Contributing', 'contributing']])] },
      { text: 'Policies', items: pages([['Terms', 'terms'], ['Privacy', 'privacy'], ['Refunds', 'refunds'], ['Security', 'security']]) },
    ],
  },
})
