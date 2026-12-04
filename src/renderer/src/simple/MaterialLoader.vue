<template>
    <span class="md-loader material-loader" role="status" :aria-label="label || '加载中'">
        <span class="material-loader-shape" aria-hidden="true" :style="{animationDelay: delay}" />
    </span>
</template>
<script setup lang="ts">
// Same shape sequence and phase as Akasha's icon('loading').
defineProps<{label?: string}>();
const delay = `-${Date.now() % 4550}ms`;
</script>
