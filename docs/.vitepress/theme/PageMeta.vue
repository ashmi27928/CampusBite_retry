<script setup lang="ts">
import { computed, ref } from 'vue'
import { useData, withBase } from 'vitepress'

const { page } = useData()
const source = computed(() => withBase(`/${page.value.relativePath.replace(/md$/, 'txt')}`))
const updated = computed(() => page.value.lastUpdated
  && new Date(page.value.lastUpdated).toLocaleDateString('en-GB', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'long', year: 'numeric' }))
const message = ref('')

async function copy() {
  try {
    const response = await fetch(source.value)
    if (!response.ok) throw new Error()
    await navigator.clipboard.writeText(await response.text())
    message.value = 'Copied'
  } catch {
    message.value = 'Could not copy'
  }
  setTimeout(() => { message.value = '' }, 2500)
}
</script>

<template>
  <div class="page-meta">
    <span v-if="updated">Last updated {{ updated }}</span>
    <button type="button" @click="copy">Copy as Markdown</button>
    <a :href="source" target="_blank" rel="noopener">View as Markdown</a>
    <span role="status">{{ message }}</span>
  </div>
</template>
