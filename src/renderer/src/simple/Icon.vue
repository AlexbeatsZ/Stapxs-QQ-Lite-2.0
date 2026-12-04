<template>
    <svg class="md-symbol" viewBox="0 0 24 24" aria-hidden="true"
        focusable="false"><path :d="paths[name as keyof typeof paths] || paths.file" /></svg>
</template>
<script setup lang="ts">
import paths from './icon-paths.json';
defineProps<{
    name: string;
}>();
</script>
<style scoped>
.md-symbol{width:1.3em;height:1.3em;fill:currentColor;vertical-align:middle;flex-shrink:0}
</style>
