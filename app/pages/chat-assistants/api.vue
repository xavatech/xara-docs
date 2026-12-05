<script setup lang="ts">
// The assistant API used to be one page. Its sections are now pages of their
// own, so an old link goes to the page that has the section it pointed at.
const pages: Record<string, string> = {
  'send-product-cards': 'messages/product-cards',
  'send-a-progress-card': 'messages/progress-cards',
  'update-a-progress-card': 'messages/progress-cards',
  'update-one-step': 'messages/progress-cards',
  'request-a-payment': 'messages/payments',
  'request-a-payment-for-a-cart': 'messages/payments',
  'request-a-location': 'messages/locations',
  'send-a-location': 'messages/locations',
  'pointers': 'messages/locations',
  'update-a-location': 'messages/locations',
  'send-a-form': 'messages/forms',
  'post-an-update': 'manage/assistant',
  'set-the-logo-and-cover': 'manage/assistant',
  'test-the-webhook': 'manage/assistant',
  'manage-the-assistant': 'manage/assistant',
  'errors': 'manage/errors',
}

onMounted(() => {
  const hash = useRoute().hash
  const page = pages[hash.slice(1)] ?? 'messages/replies'
  navigateTo(`/chat-assistants/${page}${page === 'manage/errors' ? '' : hash}`, { replace: true })
})
</script>

<template>
  <div />
</template>
