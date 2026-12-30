<script setup lang="ts">
import { computed } from 'vue'
import { useData, withBase } from 'vitepress'
import DefaultTheme from 'vitepress/theme'
import PageLinks from './PageLinks.vue'

const { page, theme, frontmatter } = useData()
const section = computed(() => theme.value.sidebar.find((s) => s.items.some((i) => `${i.link.slice(1)}.md` === page.value.relativePath)))
const footer = computed(() => theme.value.footerLinks)
</script>

<template>
  <DefaultTheme.Layout :class="{ home: frontmatter.layout === 'home' }">
    <template #nav-bar-content-after><a class="open-nomu" href="/">Open Nomu</a></template>
    <template #doc-before>
      <nav v-if="section" class="crumbs" aria-label="Breadcrumb">
        <a :href="withBase('/')">Docs</a><span aria-hidden="true">/</span><span>{{ section.text }}</span><span aria-hidden="true">/</span><span aria-current="page">{{ page.title }}</span>
      </nav>
    </template>
    <template #aside-outline-after><PageLinks /></template>
    <template #doc-footer-before><PageLinks class="below" /></template>
    <template #layout-bottom>
      <footer class="site-footer">
        <div class="columns">
          <section v-for="column in footer" :key="column.text">
            <h2>{{ column.text }}</h2>
            <ul>
              <li v-for="item in column.items" :key="item.text"><a :href="item.link.startsWith('/') && !item.app ? withBase(item.link) : item.link">{{ item.text }}</a></li>
            </ul>
          </section>
        </div>
        <p>Made by students at SRM AP. Not an official service of SRM University, AP.</p>
      </footer>
    </template>
  </DefaultTheme.Layout>
</template>
