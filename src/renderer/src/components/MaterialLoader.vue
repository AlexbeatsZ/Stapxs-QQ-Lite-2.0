<template>
    <span class="md-loader material-loader" role="status" :aria-label="label || '加载中'"
        :style="size ? {width:typeof size === 'number' ? `${size}px` : size, height:typeof size === 'number' ? `${size}px` : size} : undefined">
        <span class="material-loader-shape md3-loader-shape" aria-hidden="true" :style="{animationDelay: delay}" />
    </span>
</template>
<script setup lang="ts">
// Same shape sequence and phase as Akasha's icon('loading').
defineProps<{label?: string; size?: number | string}>();
const delay = `-${Date.now() % 4550}ms`;
</script>

<style src="../simple/shared/loader.css"></style>
<style>
.md3-loader-shape {display:block;width:100%;height:100%;background:currentColor;}
.material-loader.md-loader {display:inline-grid;place-items:center;flex:none;vertical-align:middle;width:1em;height:1em;}
#load-view {background:var(--color-card,#f8faff);}
#load-view>.material-loader {color:var(--color-main,#0b57d0);}
.msg-unknown>.material-loader {margin-right:6px;}
@media(prefers-color-scheme:dark) {#load-view{background:#101418;}#load-view>.material-loader{color:#a8c7fa;}}
</style>
