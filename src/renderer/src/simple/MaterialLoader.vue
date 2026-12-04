<template>
    <span class="md-loader" role="status" :aria-label="label || '加载中'"><svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 3 C24 3 24 9 28 9 C34 9 32 15 36 18 C40 22 32 24 31 28 C30 34 24 31 21 36 C17 40 15 32 11 32 C5 32 9 25 4 22 C0 18 9 16 8 11 C8 6 15 10 17 5 C18 3 19 3 20 3Z" /></svg></span>
</template>
<script setup lang="ts">
defineProps<{
    label?: string;
}>();
</script>
<style scoped>
.md-loader{display:inline-flex;width:28px;height:28px;color:var(--md-primary,#0b57d0);flex-shrink:0}.md-loader svg{width:100%;height:100%;animation:md-spin 2.2s linear infinite}.md-loader path{fill:currentColor;transform-origin:20px 20px;animation:md-morph 1.6s ease-in-out infinite alternate}@keyframes md-spin{to{transform:rotate(360deg)}}@keyframes md-morph{to{d:path('M20 3 C25 3 25 8 29 8 C33 8 32 14 35 17 C38 20 33 25 30 28 C27 31 24 34 20 35 C16 36 13 32 10 29 C7 26 3 23 4 19 C5 15 8 13 10 9 C12 5 16 3 20 3Z');transform:scale(.78)}}@media(prefers-reduced-motion:reduce){.md-loader svg,.md-loader path{animation:none}}
</style>
