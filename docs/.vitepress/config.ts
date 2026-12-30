import { defineConfig } from 'vitepress'

const repo = 'https://github.com/ashmi27928/NOMU'
const pages = (list: [string, string][]) => list.map(([text, page]) => ({ text, link: `/${page}` }))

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
  appearance: false,
  transformHtml: (html) => html.replace(/<script id="check-mac-os">.*?<\/script>/s, ''),
  themeConfig: {
    siteTitle: 'Nomu docs',
    logo: { src: '/logo.svg', alt: '' },
    search: { provider: 'local' },
    logoLink: { link: '/', target: '_self' }, // back to the app
    nav: [
      { text: 'Docs home', link: '/' },
      { text: 'Students', link: '/student-guide' },
      { text: 'Vendors', link: '/vendor-guide' },
      { text: 'Developers', link: '/architecture' },
    ],
    sidebar: [
      { text: 'Start', items: pages([['What is Nomu?', 'what-is-nomu'], ['Quick start', 'quick-start']]) },
      { text: 'Guides', items: pages([['Student guide', 'student-guide'], ['Add it to your phone', 'install'], ['Vendor guide', 'vendor-guide'], ['Admin guide', 'admin-guide']]) },
      { text: 'Help', items: pages([['Common questions', 'faq'], ['Troubleshooting', 'troubleshooting'], ['Contact', 'contact']]) },
      { text: 'Running Nomu', items: pages([['Set up and deploy', 'setup'], ['Launch checklist', 'launch-checklist']]) },
      {
        text: 'Developers',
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
    editLink: { pattern: `${repo}/edit/main/docs/:path`, text: 'Suggest a change to this page' },
    footer: { message: 'Made by students at SRM AP. Not an official service of SRM University, AP.' },
  },
})
