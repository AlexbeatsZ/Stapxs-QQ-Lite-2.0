<template>
    <div ref="target" :data-theme="simple.theme" />
</template>
<script setup lang="ts">
import {ref, onMounted, watch} from 'vue';
import {setErrorState} from '@renderer/simple/shared/icons.js';
import {useSimpleStore} from '@renderer/simple/state';
const props = defineProps<{message:string; retry?:boolean; retryLabel?:string}>();
const emit = defineEmits<{retry:[]}>();
const simple = useSimpleStore();
const target = ref<HTMLElement>();
function paint() {
    if (target.value) setErrorState(target.value, props.message, {retry:props.retry ? () => emit('retry') : null, retryLabel:props.retryLabel});
}
onMounted(paint);
watch(() => [props.message, props.retry, props.retryLabel], paint);
</script>
<style src="../simple/shared/feedback.css"></style>
<style>
.md-error-state .ui-icon {display:block;fill:currentColor;stroke:none;}
.md-error-state button {cursor:pointer;border:0;}
</style>
