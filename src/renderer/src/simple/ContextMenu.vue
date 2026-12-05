<template>
    <Teleport to=".qq-workspace">
        <div ref="panel" class="md-context-menu" role="menu"
            :aria-label="label"
            :style="{left:`${position.x}px`,top:`${position.y}px`,visibility:ready?'visible':'hidden'}"
            @contextmenu.prevent @keydown="navigate">
            <slot />
        </div>
    </Teleport>
</template>
<script setup lang="ts">
import {nextTick,onMounted,onUnmounted,ref,watch} from 'vue';
import {menuPosition,menuItemIndex} from './shared/context-menu.js';
const props=defineProps<{anchor:{x:number;y:number};label:string}>();
const emit=defineEmits<{close:[]}>();
const panel=ref<HTMLElement>(),position=ref({x:0,y:0}),ready=ref(false);
let previous:HTMLElement|null=null;
const items=()=>Array.from(panel.value?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)')||[]);
async function place(){
    ready.value=false;await nextTick();
    if(!panel.value)return;
    position.value=menuPosition(props.anchor,{width:panel.value.offsetWidth,height:panel.value.offsetHeight},{width:innerWidth,height:innerHeight});
    ready.value=true;await nextTick();items()[0]?.focus({preventScroll:true});
}
function close(restore=false){emit('close');if(restore&&previous?.isConnected)previous.focus();}
function outside(event:Event){if(!panel.value?.contains(event.target as Node))close();}
function onScroll(event:Event){if(!panel.value?.contains(event.target as Node))close();}
function navigate(event:KeyboardEvent){
    const list=items(),index=list.indexOf(document.activeElement as HTMLButtonElement);
    if(event.key==='Escape'){event.preventDefault();event.stopPropagation();close(true);}
    else if(event.key==='Tab')close();
    else if(['ArrowDown','ArrowUp','Home','End'].includes(event.key)){
        event.preventDefault();const next=menuItemIndex(event.key,index,list.length);
        list[next]?.focus();
    }
}
const resized=()=>close();
watch(()=>props.anchor,place);
onMounted(()=>{previous=document.activeElement as HTMLElement;void place();document.addEventListener('pointerdown',outside,true);document.addEventListener('scroll',onScroll,true);window.addEventListener('resize',resized);});
onUnmounted(()=>{document.removeEventListener('pointerdown',outside,true);document.removeEventListener('scroll',onScroll,true);window.removeEventListener('resize',resized);});
</script>
