<script setup lang="ts">
import type { ContentNavigationItem } from '@nuxt/content'

// The phone menu: every tab with its sub-categories, so a page in any of them
// is a tap away. The tab you're in starts open.
const navigation = inject<Ref<ContentNavigationItem[]>>('navigation')
const route = useRoute()
const items = computed(() => (navigation?.value || []).map(tab => ({
  ...tab,
  defaultOpen: route.path === tab.path || route.path.startsWith(`${tab.path}/`),
})))
const contentNavVariants = useUIConfig('contentNavigation')
</script>

<template>
  <UContentNavigation
    :highlight="contentNavVariants.highlight ?? true"
    :highlight-color="contentNavVariants.highlightColor"
    :variant="contentNavVariants.variant ?? 'link'"
    :color="contentNavVariants.color"
    :navigation="items"
    trailing-icon="i-lucide-chevron-right"
    :ui="{ linkTrailingIcon: 'group-data-[state=open]:rotate-90' }"
  />
</template>
