<script setup lang="ts">
import { computed } from 'vue'
import { useData, withBase } from 'vitepress'

const { page, theme } = useData()
const repo = computed(() => theme.value.socialLinks[0].link)
</script>

<template>
  <ul class="page-links">
    <li><a :href="`${repo}/edit/main/docs/${page.filePath}`">Edit this page</a></li>
    <li><a :href="`${repo}/issues/new/choose`">Report an issue</a></li>
    <li><a :href="`${repo}/fork`">Fork on GitHub</a></li>
    <li><a :href="withBase('/contact')">Contact</a></li>
  </ul>
</template>
