<template>
    <section class="md-chat chat-view" aria-label="聊天">
        <div ref="headingRoot" />
        <div v-if="searchOpen" class="md-transcript-search">
            <select v-model="searchKind" aria-label="消息类型">
                <option value="all">
                    全部类型
                </option><option value="text">
                    文字
                </option><option value="image">
                    图片
                </option><option value="record">
                    语音
                </option><option value="video">
                    视频
                </option><option value="file">
                    文件
                </option>
            </select><input v-model="search" aria-label="搜索当前已加载消息" placeholder="搜索当前已加载的消息"><button class="md-icon" aria-label="关闭搜索" @click="searchOpen = false; search = '';searchKind='all'">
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
        <div id="msgPan" ref="transcript" class="message-region"
            role="log" aria-label="聊天记录" data-scroll-owner="transcript">
            <div class="message-list">
                <div v-if="ui.nowGetHistory" class="md-history-state">
                    <MaterialLoader label="加载聊天记录" />
                </div>
                <button v-else-if="ui.canLoadHistory && chat.messageList.length" class="load-earlier" @click="older">
                    加载更早的消息
                </button>
                <MaterialError v-if="ui.loadHistoryFail" class="md-history-error" message="记录加载失败"
                    retry @retry="older" />
                <p v-if="!rows.length && !ui.nowGetHistory" class="md-empty-chat">
                    {{ search ? '没有匹配的已加载消息' : '还没有消息，打个招呼吧' }}
                </p>
                <template v-for="(run,index) in runs" :key="run.key">
                    <div v-if="index === 0 || dayOf(run.rows[0].time) !== dayOf(runs[index-1].rows.at(-1).time)" class="date-marker">
                        <span>{{ dateOf(run.rows[0].time) }}</span>
                    </div>
                    <NoticeBody v-if="run.notice" :data-message-id="String(run.rows[0].fake_message_id || run.rows[0].message_id)" :data="run.rows[0]" />
                    <div v-else class="message-run" :class="{'sender-group': chat.chatInfo.show.type === 'group' && !own(run.sender)}">
                        <div v-if="chat.chatInfo.show.type === 'group' && !own(run.sender)" class="sender-avatar-container">
                            <img class="message-mini-avatar sender-avatar" :src="getUserAvatar(run.sender.user_id)" :alt="run.sender.card || run.sender.nickname || '群成员'">
                        </div>
                        <div class="md-run-content">
                            <div v-if="chat.chatInfo.show.type === 'group' && !own(run.sender)" class="sender-name">
                                {{ run.sender.card || run.sender.nickname || run.sender.user_id }}
                            </div>
                            <div v-for="row in run.rows" :key="row.fake_message_id || row.message_id" class="message-row"
                                :class="own(row.sender)?'is-self':'is-other'" :data-forward-id="forwardId(row)" :data-message-id="String(row.fake_message_id || row.message_id)">
                                <div class="message-stack">
                                    <div class="md-message-wrap bubble" :class="{'is-recalled':row.recalled,failed:row.simple_status === 'failed', pending:['queued','sending'].includes(row.simple_status)}">
                                        <div v-if="row.simple_status === 'failed'" class="md-error-heading" role="status">
                                            <MdIcon :name="'circle-exclamation'" /><span>消息未能发送</span>
                                        </div>
                                        <MsgBody :data="row" type="body" @show-menu="(event:any)=>contextMenu(event,row)"
                                            @left-move="!row.recalled && reply(row)"
                                            @scroll-to-msg="jump" @image-loaded="imageLoaded" />
                                        <div class="message-footer md-message-meta">
                                            <span v-if="row.recalled" class="recall-label"><MdIcon name="undo" />已撤回</span>
                                            <MaterialLoader v-else-if="pending.has(key+':'+confirmedId(row))" label="正在撤回" />
                                            <time class="message-time" :datetime="new Date(row.time*1000).toISOString()" :title="formatMessageDateTime(row.time)+'（UTC+8）'"
                                                :aria-label="'发送时间：'+formatMessageDateTime(row.time)">{{ timeOf(row.time) }}</time><MaterialLoader v-if="own(row.sender) && (['queued','sending'].includes(row.simple_status) || row.fake_msg)" label="正在发送" /><span v-else-if="row.simple_status === 'failed'" role="status" title="发送失败"><MdIcon :name="'circle-exclamation'" /></span><span v-else-if="own(row.sender) && !row.recalled" title="QQ 已确认发送" aria-label="已发送"><MdIcon :name="'check'" /></span>
                                        </div>
                                        <button v-if="!row.recalled && (!row.simple_status || row.simple_status === 'sent')" class="md-message-reply md-icon" aria-label="回复这条消息"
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
                        </div>
                    </div>
                </template>
            </div>
        </div>
        <button v-if="!atBottom" class="new-messages" aria-label="回到最新消息"
            @click="bottom">
            <MdIcon :name="'arrow-down'" />
        </button>
        <Composer />
        <div ref="viewerRoot" v-html="viewerMarkup" />
        <ContextMenu v-if="menu" :anchor="menuAnchor" label="消息操作"
            @close="menu=null">
            <button v-if="!menu.recalled" class="md-context-action" role="menuitem"
                @click="reply(menu); menu=null">
                <MdIcon :name="'reply'" />回复
            </button><button v-if="menuImage" class="md-context-action" role="menuitem"
                @click="copyImage">
                <MdIcon name="image" />复制图片
            </button><button class="md-context-action" role="menuitem" @click="copy(menu)">
                <MdIcon :name="'copy'" />复制文本
            </button>
            <button v-if="forwardId(menu)" class="md-context-action" role="menuitem"
                @click="selectMessage(menu)">
                <MdIcon name="check" />选择
            </button>
            <button v-if="canRecall(menu,auth.loginInfo.uin)" class="md-context-action" role="menuitem"
                :disabled="pending.has(key+':'+confirmedId(menu))" @click="recall(menu)">
                <MdIcon name="undo" />撤回
            </button>
        </ContextMenu>
    </section>
</template>
<script setup lang="ts">
import {createForwarding} from './shared/forwarding.js';
import {forwardToRecipients} from './forward';
import MdIcon from './Icon.vue';
import {createTranscriptScroller, type TranscriptScroller} from './shared/transcript-scroll.js';
import {createChatHeading} from './shared/workspace.js';
import {createAvatarRenderer} from './shared/avatars.js';
import {icon} from './shared/icons.js';
import {formatMessageTime,formatMessageDateTime,dateLabel} from './shared/time.js';
import {createImageViewer} from './shared/image-viewer.js';
import viewerMarkup from './shared/image-viewer.html?raw';
import { Connector } from '@renderer/function/connect';
import { getOneBotResponseError } from '@renderer/function/utils/fileTransferUtil';
import { recalls, confirmedId, canRecall } from './recall';
import {downloadFile} from '@renderer/function/utils/appUtil';
import {backend} from '@renderer/runtime/backend';

import {copyMessageText} from './shared/clipboard.js';
import { computed, ref, watch, nextTick, onMounted, onUnmounted, provide, shallowRef } from 'vue';
import MsgBody from '@renderer/components/MsgBody.vue';
import NoticeBody from '@renderer/components/NoticeBody.vue';
import { useChatStore } from '@renderer/state/chat';
import { useAuthStore } from '@renderer/state/auth';
import { useContactStore } from '@renderer/state/contact';
import { useUIStore } from '@renderer/state/ui';
import { copyImageToClipboard } from '@renderer/function/utils/systemUtil';
import { getUserAvatar } from '@renderer/function/utils/userAvatar';
import { loadMoreHistoryMessages, loadHistory } from '@renderer/function/utils/appUtil';
import { getMsgRawTxt, getImageUrlData } from '@renderer/function/utils/msgUtil';
import { PopInfo, PopType } from '@renderer/function/base';
import { messageRuns, visibleOutbox, sessionKey, isBoxed } from './model';
import { useSimpleStore } from './state';
import { pinnedSession, toggleSessionPin } from './pinning';
import Composer from './Composer.vue';
import ContextMenu from './ContextMenu.vue';
import MaterialLoader from '@renderer/components/MaterialLoader.vue';
import MaterialError from '@renderer/components/MaterialError.vue';
const emit=defineEmits<{
    back: [
    ];
}>();
const headingRoot=ref<HTMLElement>(),viewerRoot=ref<HTMLElement>();
let heading:any,viewer:any;
let scroller:TranscriptScroller|undefined, savedPosition:any, needsLatest=true;
const localViewer=shallowRef<any>(null);
provide('viewer',{viewer:localViewer});
function imageGallery(){return rows.value.flatMap((row:any)=>row.message?.flatMap((segment:any,index:number)=>segment.type==='image'?[{localId:`${row.message_id}:${index}`,mediaType:'image',mediaUrl:backend.proxyUrl(segment.url||segment.file),createTime:row.time,senderDisplay:row.sender?.card||row.sender?.nickname}]:[])||[]);}
function openImage(src:string){const gallery=imageGallery(),url=backend.proxyUrl(src);let item=gallery.find((item:any)=>item.mediaUrl===url);if(!item){item={localId:url,mediaType:'image',mediaUrl:url,createTime:Date.now()/1000};gallery.push(item);}viewer?.open(item,gallery);}
let forwarding:ReturnType<typeof createForwarding> | undefined;
function forwardId(row:any) {
    const id = confirmedId(row);
    if (row.recalled || row.revoke || !row.message?.length || id == null || !String(id) || String(id) === '0') return undefined;
    return String(id);
}
function selectMessage(row:any) {
    menu.value = null;
    const id = forwardId(row);
    if (id) forwarding?.start(id);
}
onMounted(()=>{
    forwarding = createForwarding({
        chat:transcript.value!.closest<HTMLElement>('.chat-view')!, icon,
        renderAvatar:createAvatarRenderer((url:string)=>url),
        notify:text=>new PopInfo().add(PopType.ERR,text),
        recipients:()=>contacts.userList.map((item:any)=>{
            const id = item.user_id || item.group_id;
            return {id:(item.user_id?'user:':'group:')+id,
                avatarUrl:item.user_id?getUserAvatar(id,auth.jsonMap):`https://p.qlogo.cn/gh/${id}/${id}/0`,
                sessionType:item.user_id?'private':'group',
                name:item.remark || item.group_remark || item.group_name || item.nickname || String(id),
                detail:(item.user_id?'QQ · ':'群聊 · ')+id};
        }),
        send:async (mode,ids,targets)=>{
            const account = auth.loginInfo.uin;
            await forwardToRecipients(mode,ids,targets,async (action,params)=>{
                if (auth.loginInfo.uin !== account) throw new Error('登录账号已更改');
                const result = await Connector.callRawApi(action,params,60000);
                const error = getOneBotResponseError(result);
                if (error) throw new Error(error);
                return result;
            });
        }
    });
    heading=createChatHeading(headingRoot.value!,{icon,onBack:()=>{forwarding?.reset();emit('back');},onPin:pin,onSearch:()=>{searchOpen.value=!searchOpen.value;},onMedia:()=>{searchOpen.value=true;searchKind.value='image';},onRefresh:()=>{void loadHistory({...chat.chatInfo.show});},onLatest:bottom,onInfo:()=>{info.value=!info.value;}});
    viewer=createImageViewer({root:viewerRoot.value!,resolve:(url:string)=>url,gallery:imageGallery,selected:()=>({username:key.value,displayName:chat.chatInfo.show.name}),formatTime:(value:number)=>timeOf(value),requestOriginal:async()=>null,
        notify:(text:string,error=false)=>{new PopInfo().add(error?PopType.ERR:PopType.INFO,text);},
        copy:(url:string)=>copyImageToClipboard(()=>getImageUrlData(url).then(data=>data.blob)),
        download:(_button:any,url:string)=>downloadFile(url,'图片.png',()=>undefined,()=>undefined)});
    localViewer.value={open:(image:any)=>openImage(image.src),openBySrc:(_list:any,url:string)=>openImage(url)};
    updateHeading();
    scroller=createTranscriptScroller({region:transcript.value!,content:transcript.value!.querySelector('.message-list')!,visibleTop:()=>heading.header.getBoundingClientRect().bottom+8,onLatest:(latest:boolean)=>{atBottom.value=latest;}});
    scroller.latest();
});
function updateHeading(){if(!heading)return;heading.title.textContent=chat.chatInfo.show.name;heading.subtitle.textContent=chat.chatInfo.show.type==='group'?`${chat.chatInfo.info.group_members.length||'…'} 位成员`:'私聊';createAvatarRenderer((url:string)=>url)(heading.avatar,{username:String(chat.chatInfo.show.id),displayName:chat.chatInfo.show.name,avatarUrl:chat.chatInfo.show.avatar});heading.pin.setAttribute('aria-pressed',String(pinned.value));}
onUnmounted(()=>{forwarding?.destroy();scroller?.destroy();heading?.destroy();viewer?.destroy();});
const chat = useChatStore(), auth = useAuthStore(), contacts = useContactStore(), ui = useUIStore(), simple = useSimpleStore();
const menuImage = ref('');
const menuAnchor=ref({x:0,y:0});
const searchKind=ref('all');
const transcript = ref<HTMLElement>(), info = ref(false), searchOpen = ref(false), search = ref(''), atBottom = ref(true), menu = ref<any>(null);
const key = computed(() => `${auth.loginInfo.uin}:${sessionKey(chat.chatInfo.show)}`);
const pending = ref(new Set<string>());
async function recall(row:any) {
    menu.value = null;
    const scope = key.value, id = confirmedId(row), request = scope + ':' + id;
    if (!canRecall(row,auth.loginInfo.uin) || pending.value.has(request)) return;
    recalls.observe(scope, row);
    pending.value.add(request);
    try {
        const response = await Connector.callRawApi(auth.jsonMap.delete_msg?.name || 'delete_msg', {message_id:id}, 15000);
        const error = getOneBotResponseError(response);
        if (error) throw new Error(error);
        recalls.mark(scope, id);
    } catch (error) {
        if (key.value === scope) new PopInfo().add(PopType.ERR,'撤回未确认，请检查 QQ 记录。' + (error instanceof Error ? error.message : ''));
    } finally {
        pending.value.delete(request);
    }
}
const rows = computed(() => recalls.project(key.value, [...chat.messageList, ...visibleOutbox(chat.messageList, simple.outbox.filter(x => x.simple_key === key.value))]).filter(row => (!search.value || getMsgRawTxt(row).toLowerCase().includes(search.value.toLowerCase())) && (searchKind.value==='all'||row.message?.some((segment:any)=>segment.type===searchKind.value))).sort((a, b) => a.time - b.time));
// Capture readable history before a later page or a chat switch can replace it.
watch(() => chat.messageList.slice(), list => {
    for (const row of list) recalls.observe(key.value, row);
}, {immediate:true});
const runs = computed(() => messageRuns(rows.value));
const nativeKey = computed(() => sessionKey(chat.chatInfo.show));
const pinned = computed(() => pinnedSession(Number(chat.chatInfo.show.id), chat.chatInfo.show.type));
const boxed = computed(() => { const item = contacts.userList.find(x => String(x.group_id) === String(chat.chatInfo.show.id)) || { group_id: chat.chatInfo.show.id }; const native = simple.nativeSessions[nativeKey.value]?.boxed; return isBoxed({ ...item, ...(typeof native === 'boolean' ? { is_in_group_box: native } : {}) }, simple.overrides); });
const own = (sender: any) => String(sender?.user_id) === String(auth.loginInfo.uin);
const dayOf = (time: number) => Math.floor((Number(time) + 8 * 3600) / 86400);
const dateOf=dateLabel;
const timeOf=formatMessageTime;
async function pin() { try {
    await toggleSessionPin(Number(chat.chatInfo.show.id), chat.chatInfo.show.type as 'user' | 'group');
}
catch (error) {
    new PopInfo().add(PopType.ERR, error instanceof Error ? error.message : String(error));
} }
watch(()=>[chat.chatInfo.show.name,chat.chatInfo.show.avatar,chat.chatInfo.info.group_members.length,pinned.value],updateHeading);
function bottom() { atBottom.value = true; scroller?.latest(); }
function older() {
    if (ui.nowGetHistory) return;
    const first=chat.messageList.find(x=>!x.fake_message_id);
    if (!first) return;
    ui.nowGetHistory=true;
    if (!loadMoreHistoryMessages(first.message_id,40)) ui.nowGetHistory=false;
}
function imageLoaded() { scroller?.align(); }
function reply(row: any) { simple.draft(key.value).reply = row; nextTick(() => document.getElementById('messageInput')?.focus({preventScroll:true})); }
function contextMenu(event: any, row: any) { menuAnchor.value={x:event.x,y:event.y};menuImage.value = event.target instanceof HTMLImageElement && event.target.name !== 'avatar' ? event.target.src : ''; menu.value = row; }
function jump(id: any) { const el = document.getElementById('chat-' + id); if (el) {
    scroller?.locate(el.closest<HTMLElement>('[data-message-id]') || el);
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
    simple.drafts.set(key.value, row.simple_recover); dismiss(row); nextTick(() => document.getElementById('messageInput')?.focus({preventScroll:true})); }
watch(key, () => { forwarding?.reset();menu.value=null;info.value=false;search.value='';searchOpen.value=false;searchKind.value='all';viewer?.close();needsLatest=true;atBottom.value=true; }, {flush:'sync'});
const layoutSource=()=>[rows.value,ui.nowGetHistory] as const;
watch(layoutSource,()=>{savedPosition=needsLatest?{atLatest:true}:scroller?.capture();}, {flush:'pre'});
watch(layoutSource,()=>{forwarding?.refresh();if(savedPosition)scroller?.restore(savedPosition);if(!ui.nowGetHistory)needsLatest=false;}, {flush:'post'});
</script>
