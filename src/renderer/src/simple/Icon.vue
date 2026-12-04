<template>
    <svg class="md-symbol ui-icon material-icon" viewBox="0 0 24 24" aria-hidden="true"
        focusable="false"><path :d="pathOf(name)" /></svg>
</template>
<script setup lang="ts">
import {materialIconPaths as paths} from './shared/icons.js';
import extras from './icon-paths.json';
const aliases: Record<string,string> = {'thumbtack': 'pin', 'comment-dots': 'chat', 'comment': 'chat', 'comments': 'chat', 'user-group': 'users', 'gear': 'settings', 'moon': 'theme', 'sun': 'theme', 'rotate-right': 'refresh', 'magnifying-glass': 'search', 'xmark': 'close', 'circle-info': 'info', 'file-lines': 'file', 'arrow-left': 'back', 'arrow-down': 'down', 'circle-exclamation': 'warning', 'rotate-left': 'undo', 'arrow-up': 'send', 'chevron-down': 'chevronDown'};
function pathOf(name:string) { return paths[(aliases[name] || name) as keyof typeof paths] || extras[name as keyof typeof extras] || paths.file; }
defineProps<{
    name: string;
}>();
</script>
<style scoped>
.md-symbol{width:1.3em;height:1.3em;fill:currentColor;vertical-align:middle;flex-shrink:0}
</style>
