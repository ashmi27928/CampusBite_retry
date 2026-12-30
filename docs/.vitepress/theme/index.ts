import DefaultTheme from 'vitepress/theme'
import Layout from './Layout.vue'
import PageMeta from './PageMeta.vue'
import './style.css'

export default {
  extends: DefaultTheme,
  Layout,
  enhanceApp: ({ app }) => { app.component('PageMeta', PageMeta) }, // config.ts puts one under each title
}
