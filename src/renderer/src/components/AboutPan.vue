<template>
    <section class="qq-about ss-card" aria-label="关于 qq-web">
        <div class="qq-about-mark" aria-hidden="true">
            Q
        </div>
        <h2>qq-web</h2><p>{{ packageInfo.version }}</p>
        <div class="qq-about-links">
            <a :href="packageInfo.homepage" target="_blank" rel="noopener noreferrer">项目源码</a>
            <a href="./licenses/qq-web-notice.txt" target="_blank">许可与来源</a>
            <a href="./licenses/agpl-3.0.txt" target="_blank">AGPL-3.0</a>
            <a href="./licenses/wechat-ui-notice.txt" target="_blank">界面组件许可</a>
        </div>
    </section>
</template>
<script setup lang="ts">
import packageInfo from '../../../../package.json';
defineProps<{showUI?:boolean}>();
</script>
<style>
.qq-about {padding:28px;display:flex;align-items:center;flex-direction:column;gap:10px;text-align:center;}
.qq-about-mark {display:grid;place-items:center;width:64px;height:64px;border-radius:20px;background:#0b57d0;color:white;font:650 40px Roboto,sans-serif;}
.qq-about h2 {margin:0;font-size:22px;font-weight:500;}
.qq-about p {margin:0;opacity:.7;font-size:12px;}
.qq-about-links {display:flex;flex-wrap:wrap;gap:12px;justify-content:center;padding-top:12px;font-size:12px;}
</style>
