import { defineConfig } from 'vitepress'

const repo = 'https://github.com/ashmi27928/NOMU'

export default defineConfig({
  title: 'Nomu Docs',
  description: 'Guides for ordering, running an outlet and managing Nomu',
  lang: 'en-IN',
  cleanUrls: true,
  themeConfig: {
    search: { provider: 'local' },
    nav: [
      { text: 'Students', link: '/student-guide' },
      { text: 'Vendors', link: '/vendor-guide' },
      { text: 'Set up', link: '/setup' },
    ],
    sidebar: [
      {
        text: 'Using Nomu',
        items: [
          { text: 'Student guide', link: '/student-guide' },
          { text: 'Vendor guide', link: '/vendor-guide' },
          { text: 'Admin guide', link: '/admin-guide' },
        ],
      },
      {
        text: 'Running Nomu',
        items: [
          { text: 'Set up and deploy', link: '/setup' },
          { text: 'How it works', link: '/how-it-works' },
        ],
      },
      {
        text: 'About',
        items: [
          { text: 'Privacy', link: '/privacy' },
          { text: 'Contact', link: '/contact' },
          { text: 'Photo credits', link: '/photo-credits' },
        ],
      },
    ],
    socialLinks: [{ icon: 'github', link: repo }],
    editLink: { pattern: `${repo}/edit/main/docs/:path`, text: 'Suggest a change to this page' },
  },
})
