<template>
    <div ref="shell" class="qq-workspace" :data-theme="appearance"
        :class="{'has-chat': simple.mobileChat}">
        <div ref="workspaceRoot" class="workspace-mount" />
        <main class="chat-pane" aria-label="聊天内容">
            <Chat v-if="chat.chatInfo.show.id" @back="simple.mobileChat = false" />
            <section v-else class="empty-state">
                <div class="empty-card">
                    <MdIcon name="chat" /><strong>选择联系人开始聊天</strong><span>好友、群聊和收纳盒，各在其位。</span>
                </div>
            </section>
        </main>
        <div v-if="about" class="md-context-mask" @click.self="about=false">
            <div class="md-dialog" role="dialog" aria-modal="true"
                aria-label="关于 qq-web">
                <AboutPan /><button class="md-action" @click="about=false">
                    关闭
                </button>
            </div>
        </div>
        <ContextMenu v-if="context" :anchor="contextAnchor" :label="`${nameOf(context)}的操作`"
            @close="context = null">
            <button class="md-action" role="menuitem" @click="open(context); context=null">
                <MdIcon name="chat" />打开聊天
            </button>
            <button v-if="view === 'recent'" class="md-action" role="menuitem"
                :disabled="!!context.archive_reason" @click="archiveConversation(context)">
                <MdIcon name="box" />{{ context.archive_reason || (archived(context) ? '取消归档' : '归档对话') }}
            </button>
            <button class="md-action" role="menuitem" @click="pin(context)">
                <MdIcon name="pin" />{{ pinned(context)?'取消置顶':'置顶' }}
            </button>
            <button v-if="!context.user_id" class="md-action" role="menuitem"
                @click="simple.setBox(context.group_id,!boxed(context));context=null">
                <MdIcon name="box" />{{ boxed(context)?'移出收纳盒':'移入收纳盒' }}
            </button>
        </ContextMenu>
    </div>
</template>
<script setup lang="ts">
import MdIcon from './Icon.vue';
import {createWorkspaceUI,createAccountSettings} from './shared/workspace.js';
import {createAvatarRenderer} from './shared/avatars.js';
import {icon} from './shared/icons.js';
import AboutPan from '@renderer/components/AboutPan.vue';
import { computed, ref, watch, watchEffect, onMounted, onUnmounted } from 'vue';
import { useContactStore } from '@renderer/state/contact';
import { useAuthStore } from '@renderer/state/auth';
import { useChatStore } from '@renderer/state/chat';
import { useSettingsStore } from '@renderer/state/settings';
import { login } from '@renderer/function/connect';
import { reloadUsers } from '@renderer/function/utils/appUtil';
import { PopInfo, PopType } from '@renderer/function/base';
import { getUserAvatar } from '@renderer/function/utils/userAvatar';
import { isBoxed } from './model';
import { readNativeSessions } from './native-sessions';
import { pinnedSession, toggleSessionPin } from './pinning';
import { useSimpleStore } from './state';
import Chat from './Chat.vue';
import ContextMenu from './ContextMenu.vue';



import './workspace.css';
import './shared/base.css';
import './shared/material.css';
import './wechat-adapter.css';
import './shared/media.css';
import {mountMaterialRipple} from './material';
const emit = defineEmits<{
    open: [
        value: any
    ];
    advanced: [
    ];
}>();
const contacts = useContactStore(), auth = useAuthStore(), chat = useChatStore(), settings = useSettingsStore(), simple = useSimpleStore();


const view = ref('recent'), search = ref(''), context = ref<any>(null);
const contextAnchor=ref({x:0,y:0}), about=ref(false);
const archiveOpen=ref(false);
const collectionOpen = ref(false), contactKind = ref('all'), accountMenu = ref(false);
function changeView(next: string) { view.value = next; collectionOpen.value = false; archiveOpen.value=false; }
const osDark = ref(matchMedia('(prefers-color-scheme: dark)').matches);
const media = matchMedia('(prefers-color-scheme: dark)');
const mediaChange = () => { osDark.value = media.matches; };
const appearance = computed(() => simple.theme === 'system' ? osDark.value ? 'dark' : 'light' : simple.theme);


const all = computed<any[]>(() => contacts.userList);
const sessions = computed(() => {
    const map = new Map<string, any>();
    for (const item of [...contacts.userList.filter(x => pinned(x)), ...contacts.baseOnMsgList.values()])
        map.set(keyOf(item), { ...all.value.find(x => keyOf(x) === keyOf(item)), ...item });
    const projected=simple.conversationItems([...map.values()].map(archiveItem),(record:any)=>{
        const [type,id]=record.username.split(':');
        const contact=contacts.userList.find(item=>String(item.user_id||item.group_id)===id && (type==='user'?!!item.user_id:!item.user_id));
        const ready=contacts.readyLists.has(type==='group'?'group':'friend');
        return {...record,archiveReason:ready?(contact?'':type==='group'?'已退出群聊':'好友已删除'):record.archiveReason||''};
    });
    return projected.map(record=>{const [type,id]=record.username.split(':');return {...map.get(record.username),...(type==='user'?{user_id:Number(id),nickname:record.displayName}:{group_id:Number(id),group_name:record.displayName}),time:record.lastTimestamp,raw_msg_base:record.preview,archive_reason:record.archiveReason};}).sort((a, b) => Number(pinned(b)) - Number(pinned(a)) || Number(b.time || 0) - Number(a.time || 0));
});
const groups = computed(() => all.value.filter(x => x.group_id && !x.user_id));
const archivedSessions=computed(()=>sessions.value.filter(archived));
const boxContacts = computed(() => groups.value.filter(item => boxed(item) && (view.value !== 'recent' || !archived(item))));
function match(item: any) { const q = search.value.trim().toLowerCase(); return !q || `${item.nickname || ''} ${item.remark || ''} ${item.group_name || ''} ${item.user_id || item.group_id}`.toLowerCase().includes(q); }
const sections = computed(() => {
    if (view.value === 'recent' && archiveOpen.value) return [{id:'archives',title:'',items:archivedSessions.value.filter(match)}];
    if (view.value === 'recent' && collectionOpen.value)
        return [{ id: 'box', title: '', items: boxContacts.value.filter(match) }];
    if (view.value === 'recent') {
        const visible = sessions.value.filter(x => !archived(x) && !boxed(x) && match(x));
        return [{ id: 'pinned', title: visible.some(pinned) ? '置顶' : '', items: visible.filter(pinned) }, { id: 'recent', title: visible.some(pinned) ? '最近聊天' : '', items: visible.filter(x => !pinned(x)) }];
    }
    if (contactKind.value === 'groups')
        return [{ id: 'normal-groups', title: '收纳盒外的群', items: groups.value.filter(x => !boxed(x) && match(x)) }, { id: 'box-groups', title: '群收纳盒', items: boxContacts.value.filter(match) }];
    const friends = all.value.filter(x => x.user_id && match(x));
    const cats = settings.classes || [];
    const items = cats.map((c: any) => ({ id: `friend-${c.class_id}`, title: c.class_name, items: friends.filter(x => x.class_id === c.class_id) }));
    const others = friends.filter(x => !cats.some((c: any) => c.class_id === x.class_id));
    if (others.length || !items.length)
        items.push({ id: 'friends-other', title: '我的好友', items: others });
    if (contactKind.value === 'services') return [];
    return contactKind.value === 'all' ? [...items,{id:'groups',title:'群聊',items:groups.value.filter(match)}] : items;
});
function pinned(item: any) { return pinnedSession(Number(item.user_id || item.group_id), item.user_id ? 'user' : 'group'); }
function boxed(item: any) { const native = simple.nativeSessions[keyOf(item)]?.boxed; return isBoxed({ ...item, ...(typeof native === 'boolean' ? { is_in_group_box: native } : {}) }, simple.overrides); }
let metadataGeneration = 0;
async function syncNative() {
    const generation = ++metadataGeneration, account = String(auth.loginInfo.uin);
    simple.nativeStatus = 'loading';
    try {
        const rows = await readNativeSessions(auth.jsonMap?.native_sessions);
        if (generation !== metadataGeneration || account !== String(auth.loginInfo.uin))
            return;
        simple.nativeSessions = Object.fromEntries((rows || []).map(row => [`${row.type}:${row.id}`, row]));
        simple.nativeStatus = rows === null ? 'unsupported' : 'ready';
    }
    catch (error) {
        if (generation !== metadataGeneration || account !== String(auth.loginInfo.uin))
            return;
        simple.nativeStatus = 'error';
        simple.nativeError = String(error);
    }
}
function refreshContacts() { reloadUsers(); void syncNative(); }
async function pin(item: any) { try {
    await toggleSessionPin(Number(item.user_id || item.group_id), item.user_id ? 'user' : 'group');
    context.value = null;
}
catch (error) {
    new PopInfo().add(PopType.ERR, error instanceof Error ? error.message : String(error));
} }
function keyOf(item: any) { return `${item.user_id ? 'user' : 'group'}:${item.user_id || item.group_id}`; }
function nameOf(item: any) { return item.remark || item.group_remark || item.group_name || item.nickname || String(item.user_id || item.group_id); }
function avatar(id: number) { return getUserAvatar(id, auth.jsonMap); }
function groupAvatar(id: number) { return `https://p.qlogo.cn/gh/${id}/${id}/0`; }
function selected(item: any) { return chat.chatInfo.show.type === (item.user_id ? 'user' : 'group') && String(chat.chatInfo.show.id) === String(item.user_id || item.group_id); }
function preview(item: any) { return item.raw_msg_base || item.raw_msg || (item.user_id ? item.longNick || '点击开始聊天' : `${item.member_count || ''}${item.member_count ? ' 位成员' : '群聊'}`); }
function formatTime(time: any) { if (!time)
    return ''; const date = new Date(Number(time) < 1e12 ? Number(time) * 1000 : Number(time)); return new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Shanghai' }).format(date); }
function archiveItem(item: any) {return {username:keyOf(item),displayName:nameOf(item),avatarUrl:item.user_id?avatar(item.user_id):groupAvatar(item.group_id),conversationKind:item.user_id?'private':'group',sessionType:item.user_id?'private':'group',lastTimestamp:Number(item.time||0)>1e12?Number(item.time)/1000:Number(item.time||0),lastMessageId:item.message_id||'',preview:preview(item),archiveReason:item.archive_reason||''};}
function archived(item:any) {return simple.isArchived(archiveItem(item));}
function archiveConversation(item:any) {simple.setArchived(archiveItem(item),!archived(item));context.value=null;}
function open(item: any) { const id = item.user_id || item.group_id; simple.mobileChat = true; if (selected(item))
    return; contacts.baseOnMsgList.set(Number(id), item); if (item.new_msg) {
    item.new_msg = false;
    contacts.newMsgCount = Math.max(0, contacts.newMsgCount - 1);
} emit('open', { id, type: item.user_id ? 'user' : 'group', name: nameOf(item), avatar: item.user_id ? avatar(id) : groupAvatar(id) }); }
function setTheme(value: string) {
    simple.theme = value;
    try { localStorage.setItem('qq-appearance', value); }
    catch { /* preference unavailable */ }
}
function escape(event: KeyboardEvent) { if (event.key === 'Escape') { context.value = null; accountMenu.value = false; about.value = false; } }
watch(() => auth.loginInfo.uin, id => { simple.loadAccount(String(id)); void syncNative(); }, { immediate: true });
let removeRipple=()=>{};
const shell=ref<HTMLElement>(),workspaceRoot=ref<HTMLElement>();
let workspace:any,accountSettings:any;
const normalized=(item:any)=>({username:keyOf(item),displayName:nameOf(item),avatarUrl:item.user_id?avatar(item.user_id):groupAvatar(item.group_id),sessionType:item.user_id?'private':'group',conversationKind:item.user_id?'private':'group',lastTimestamp:item.time,unreadCount:item.new_msg?1:0,pinned:pinned(item),selected:selected(item),preview:item.archive_reason?`${item.archive_reason} · ${preview(item)}`:preview(item),source:item});
watchEffect(()=>{
    const activeSections=sections.value.map(section=>({...section,items:section.items.map(normalized)}));
    workspace?.update({view:view.value==='recent'?'chats':'contacts',filter:contactKind.value,items:activeSections.flatMap(section=>section.items),sections:activeSections,
        liveText:login.status?'实时同步':'连接已断开',online:login.status,loading:!!contacts.pendingLists.size,error:contacts.listError,
        person:{username:String(auth.loginInfo.uin),displayName:auth.loginInfo.nickname||'我的账号',avatarUrl:avatar(auth.loginInfo.uin)},
        archives:{opened:archiveOpen.value,visible:view.value==='recent'&&!archiveOpen.value&&!collectionOpen.value,count:archivedSessions.value.length,open:()=>{archiveOpen.value=true;collectionOpen.value=false;},close:()=>{archiveOpen.value=false;}},
        collection:{opened:collectionOpen.value,visible:view.value==='recent'&&!archiveOpen.value&&!collectionOpen.value&&!search.value&&boxContacts.value.length>0,count:boxContacts.value.length,open:()=>{collectionOpen.value=true;},close:()=>{collectionOpen.value=false;}}});
    accountSettings?.update({theme:simple.theme,connection:login.status?'QQ 已连接':'QQ 连接已断开'});
});
watch(accountMenu,open=>{if(open)accountSettings?.open();});

onMounted(() => {
    workspace=createWorkspaceUI({root:workspaceRoot.value!,icon,renderAvatar:createAvatarRenderer((url:string)=>url),formatTime,
        onView:(value:string)=>changeView(value==='chats'?'recent':'contacts'),onSearch:(value:string)=>{search.value=value;},
        onFilter:(value:string)=>{contactKind.value=value;},onRefresh:refreshContacts,onAccount:()=>{accountMenu.value=true;accountSettings.open();},
        connectionLabel:'连接与设置',onConnection:()=>emit('advanced'),onOpen:(item:any)=>open(item.source),onContext:(item:any,trigger:any,anchor:any)=>{contextAnchor.value={...anchor};context.value=item.source;}});
    accountSettings=createAccountSettings(workspaceRoot.value!,{icon,onTheme:setTheme,connectionLabel:'连接与设置',onConnection:()=>emit('advanced'),onAbout:()=>{about.value=true;}});
    accountSettings.dialog.addEventListener('close',()=>{accountMenu.value=false;});
    // Trigger the already tracked reactive projection once the DOM adapter exists.
    contactKind.value='private';contactKind.value='all';
    void syncNative();
    removeRipple = mountMaterialRipple(shell.value!); document.title = 'qq-web'; try {
    const saved = localStorage.getItem('qq-appearance');
    if (saved && ['system', 'light', 'dark'].includes(saved))
        simple.theme = saved;
}
catch { /* defaults */ } media.addEventListener('change', mediaChange); document.addEventListener('keydown', escape); });
onUnmounted(() => { workspace?.destroy();accountSettings?.destroy();removeRipple(); media.removeEventListener('change', mediaChange); document.removeEventListener('keydown', escape); });
</script>
