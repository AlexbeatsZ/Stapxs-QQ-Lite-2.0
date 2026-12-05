<template>
    <section class="md-chat chat-view" aria-label="聊天">
        <header class="md-chat-header chat-heading">
            <button class="md-icon md-back" aria-label="返回会话列表" @click="$emit('back')">
                <MdIcon :name="'arrow-left'" />
            </button><img :src="chat.chatInfo.show.avatar" alt=""><button class="md-chat-title" @click="info = !info">
                <strong>{{ chat.chatInfo.show.name }}</strong><small>{{ chat.chatInfo.show.type === 'group' ? `${chat.chatInfo.info.group_members.length || '…'} 位成员` : '私聊' }}</small>
            </button><button class="md-icon" aria-label="在聊天中搜索" title="搜索消息"
                @click="searchOpen = !searchOpen">
                <MdIcon :name="'magnifying-glass'" />
            </button><button class="md-icon" aria-label="聊天信息" title="聊天信息"
                @click="info = !info">
                <MdIcon :name="'ellipsis-vertical'" />
            </button>
        </header>
        <div v-if="searchOpen" class="md-transcript-search">
            <input v-model="search" aria-label="搜索当前已加载消息" placeholder="搜索当前已加载的消息"><button class="md-icon" aria-label="关闭搜索" @click="searchOpen = false; search = ''">
                <MdIcon :name="'xmark'" />
            </button>
        </div>
        <div v-if="info" class="md-info-card">
            <img :src="chat.chatInfo.show.avatar" alt=""><h2>{{ chat.chatInfo.show.name }}</h2><p>{{ chat.chatInfo.show.type === 'group' ? '群号' : 'QQ' }} · {{ chat.chatInfo.show.id }}</p><button class="md-action"
                @click="pin">
                <MdIcon name="thumbtack" />{{ pinned ? '取消置顶' : '置顶' }}
            </button><button v-if="chat.chatInfo.show.type === 'group'" class="md-action" @click="simple.setBox(chat.chatInfo.show.id,!boxed)">
                <MdIcon :name="'box-archive'" />{{ boxed ? '移出收纳盒' : '移入收纳盒' }}
            </button><button class="md-action" @click="info=false">
                关闭
            </button>
        </div>
        <div id="msgPan" ref="transcript" class="md-transcript message-region"
            role="log" aria-label="聊天记录" @scroll="scroll">
            <div class="md-transcript-inner">
                <div v-if="ui.nowGetHistory" class="md-history-state">
                    <MaterialLoader label="加载聊天记录" />
                </div>
                <button v-else-if="ui.canLoadHistory && chat.messageList.length" class="md-history-button" @click="older">
                    加载更早的消息
                </button>
                <MaterialError v-if="ui.loadHistoryFail" class="md-history-error" message="记录加载失败"
                    retry @retry="older" />
                <p v-if="!rows.length && !ui.nowGetHistory" class="md-empty-chat">
                    {{ search ? '没有匹配的已加载消息' : '还没有消息，打个招呼吧' }}
                </p>
                <template v-for="(run,index) in runs" :key="run.key">
                    <div v-if="index === 0 || dayOf(run.rows[0].time) !== dayOf(runs[index-1].rows.at(-1).time)" class="md-day">
                        <span>{{ dateOf(run.rows[0].time) }}</span>
                    </div>
                    <NoticeBody v-if="run.notice" :data="run.rows[0]" />
                    <div v-else class="md-sender-run" :class="{own: own(run.sender), group: chat.chatInfo.show.type === 'group'}">
                        <div v-if="chat.chatInfo.show.type === 'group' && !own(run.sender)" class="md-avatar-rail">
                            <img :src="getUserAvatar(run.sender.user_id)" :alt="run.sender.card || run.sender.nickname || '群成员'">
                        </div>
                        <div class="md-run-content">
                            <div v-if="chat.chatInfo.show.type === 'group' && !own(run.sender)" class="md-sender-name">
                                {{ run.sender.card || run.sender.nickname || run.sender.user_id }}
                            </div>
                            <div v-for="row in run.rows" :key="row.fake_message_id || row.message_id" class="md-message-wrap"
                                :class="{failed:row.simple_status === 'failed', pending:['queued','sending'].includes(row.simple_status)}">
                                <div v-if="row.simple_status === 'failed'" class="md-error-heading" role="status">
                                    <MdIcon :name="'circle-exclamation'" /><span>消息未能发送</span>
                                </div>
                                <MsgBody :data="row" @show-menu="(event:any)=>contextMenu(event,row)" @left-move="reply(row)"
                                    @scroll-to-msg="jump" @image-loaded="imageLoaded" />
                                <div class="md-message-meta">
                                    <time>{{ timeOf(row.time) }}</time><MaterialLoader v-if="own(row.sender) && (['queued','sending'].includes(row.simple_status) || row.fake_msg)" label="正在发送" /><span v-else-if="row.simple_status === 'failed'" role="status" title="发送失败"><MdIcon :name="'circle-exclamation'" /></span><span v-else-if="own(row.sender)" title="QQ 已确认发送" aria-label="已发送"><MdIcon :name="'check'" /></span>
                                </div>
                                <button v-if="!row.simple_status || row.simple_status === 'sent'" class="md-message-reply md-icon" aria-label="回复这条消息"
                                    title="回复" @click="reply(row)">
                                    <MdIcon :name="'reply'" />
                                </button>
                                <div v-if="row.simple_status === 'failed'" class="md-failed-controls">
                                    <span>{{ row.simple_error }}{{ row.simple_after ? '；后续内容尚未发送' : '' }}</span><button class="md-icon" aria-label="恢复未发送内容" title="恢复未发送内容"
                                        @click="restore(row)">
                                        <MdIcon :name="'rotate-left'" />
                                    </button><button class="md-icon" aria-label="移除此失败记录" title="移除此失败记录"
                                        @click="dismiss(row)">
                                        <MdIcon :name="'xmark'" />
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </template>
            </div>
        </div>
        <button v-if="!atBottom" class="md-jump-bottom" aria-label="回到最新消息"
            @click="bottom">
            <MdIcon :name="'arrow-down'" />
        </button>
        <Composer />
        <ContextMenu v-if="menu" :anchor="menuAnchor" label="消息操作"
            @close="menu=null">
            <button class="md-action" role="menuitem" @click="reply(menu); menu=null">
                <MdIcon :name="'reply'" />回复
            </button><button v-if="menuImage" class="md-action" role="menuitem"
                @click="copyImage">
                <MdIcon name="image" />复制图片
            </button><button class="md-action" role="menuitem" @click="copy(menu)">
                <MdIcon :name="'copy'" />复制文本
            </button>
        </ContextMenu>
    </section>
</template>
<script setup lang="ts">
import MdIcon from './Icon.vue';
import {copyMessageText} from './shared/clipboard.js';
import { computed, ref, watch, nextTick } from 'vue';
import MsgBody from '@renderer/components/MsgBody.vue';
import NoticeBody from '@renderer/components/NoticeBody.vue';
import { useChatStore } from '@renderer/state/chat';
import { useAuthStore } from '@renderer/state/auth';
import { useContactStore } from '@renderer/state/contact';
import { useUIStore } from '@renderer/state/ui';
import { copyImageToClipboard } from '@renderer/function/utils/systemUtil';
import { getUserAvatar } from '@renderer/function/utils/userAvatar';
import { loadMoreHistoryMessages } from '@renderer/function/utils/appUtil';
import { getMsgRawTxt, getImageUrlData } from '@renderer/function/utils/msgUtil';
import { PopInfo, PopType } from '@renderer/function/base';
import { messageRuns, visibleOutbox, sessionKey, isBoxed } from './model';
import { useSimpleStore } from './state';
import { pinnedSession, toggleSessionPin } from './pinning';
import Composer from './Composer.vue';
import ContextMenu from './ContextMenu.vue';
import MaterialLoader from '@renderer/components/MaterialLoader.vue';
import MaterialError from '@renderer/components/MaterialError.vue';
defineEmits<{
    back: [
    ];
}>();
const chat = useChatStore(), auth = useAuthStore(), contacts = useContactStore(), ui = useUIStore(), simple = useSimpleStore();
const menuImage = ref('');
const menuAnchor=ref({x:0,y:0});
const transcript = ref<HTMLElement>(), info = ref(false), searchOpen = ref(false), search = ref(''), atBottom = ref(true), menu = ref<any>(null);
const key = computed(() => `${auth.loginInfo.uin}:${sessionKey(chat.chatInfo.show)}`);
const rows = computed(() => [...chat.messageList, ...visibleOutbox(chat.messageList, simple.outbox.filter(x => x.simple_key === key.value))].filter(row => !search.value || getMsgRawTxt(row).toLowerCase().includes(search.value.toLowerCase())).sort((a, b) => a.time - b.time));
const runs = computed(() => messageRuns(rows.value));
const nativeKey = computed(() => sessionKey(chat.chatInfo.show));
const pinned = computed(() => pinnedSession(Number(chat.chatInfo.show.id), chat.chatInfo.show.type));
const boxed = computed(() => { const item = contacts.userList.find(x => String(x.group_id) === String(chat.chatInfo.show.id)) || { group_id: chat.chatInfo.show.id }; const native = simple.nativeSessions[nativeKey.value]?.boxed; return isBoxed({ ...item, ...(typeof native === 'boolean' ? { is_in_group_box: native } : {}) }, simple.overrides); });
const own = (sender: any) => String(sender?.user_id) === String(auth.loginInfo.uin);
const dayOf = (time: number) => Math.floor((Number(time) + 8 * 3600) / 86400);
const dateOf = (time: number) => new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric', timeZone: 'Asia/Shanghai' }).format(new Date(time * 1000));
const timeOf = (time: number) => new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Shanghai' }).format(new Date(time * 1000));
async function pin() { try {
    await toggleSessionPin(Number(chat.chatInfo.show.id), chat.chatInfo.show.type as 'user' | 'group');
}
catch (error) {
    new PopInfo().add(PopType.ERR, error instanceof Error ? error.message : String(error));
} }
function bottom() { atBottom.value = true; const el = transcript.value; if (el)
    el.scrollTop = el.scrollHeight; }
function scroll() { const el = transcript.value; if (el)
    atBottom.value = el.scrollHeight - el.scrollTop - el.clientHeight < 100; }
let anchor: {
    height: number;
    top: number;
} | null = null;
function older() { if (ui.nowGetHistory)
    return; const first = chat.messageList.find(x => !x.fake_message_id); if (!first)
    return; const el = transcript.value; if (el)
    anchor = { height: el.scrollHeight, top: el.scrollTop }; ui.nowGetHistory = true; if (!loadMoreHistoryMessages(first.message_id, 40))
    ui.nowGetHistory = false; }
function imageLoaded() { if (atBottom.value)
    bottom(); }
function reply(row: any) { simple.draft(key.value).reply = row; nextTick(() => document.getElementById('main-input-ex')?.focus()); }
function contextMenu(event: any, row: any) { menuAnchor.value={x:event.x,y:event.y};menuImage.value = event.target instanceof HTMLImageElement && event.target.name !== 'avatar' ? event.target.src : ''; menu.value = row; }
function jump(id: any) { const el = document.getElementById('chat-' + id); if (el) {
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    atBottom.value = false;
}
else
    new PopInfo().add(PopType.INFO, '原消息不在当前记录中，请先加载更早的消息'); }
function copyImage() { const url = menuImage.value; const task = copyImageToClipboard(() => getImageUrlData(url).then(data => data.blob)); menu.value = null; void task.catch(error => new PopInfo().add(PopType.ERR, '图片复制失败：' + String(error))); }
async function copy(row: any) {
    const copied = await copyMessageText(getMsgRawTxt(row));
    menu.value = null;
    if (!copied)
        new PopInfo().add(PopType.ERR, '复制失败，请检查浏览器剪贴板权限');
}
function dismiss(row: any) { simple.outbox = simple.outbox.filter(x => x.fake_message_id !== row.fake_message_id); }
function restore(row: any) { const current = simple.draft(key.value); if (current.text || current.files.length) {
    new PopInfo().add(PopType.INFO, '输入框已有草稿，请先发送或保存当前内容');
    return;
} if (row.simple_recover)
    simple.drafts.set(key.value, row.simple_recover); dismiss(row); nextTick(() => document.getElementById('main-input-ex')?.focus()); }
watch(key, () => { info.value = false; search.value = ''; searchOpen.value = false; atBottom.value = true; anchor = null; nextTick(bottom); });
watch(() => [rows.value.length, ui.nowGetHistory] as const, async () => { await nextTick(); const el = transcript.value; if (anchor && !ui.nowGetHistory && el) {
    el.scrollTop = anchor.top + el.scrollHeight - anchor.height;
    anchor = null;
    return;
} if (atBottom.value)
    bottom(); }, { immediate: true });
</script>
