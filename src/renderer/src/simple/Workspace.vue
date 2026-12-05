<template>
    <div class="qq-workspace" :data-theme="appearance" :class="{'has-chat': simple.mobileChat}">
        <nav class="md-rail rail" aria-label="主导航">
            <div class="md-brand brand-mark md-monogram" title="qq-web" aria-label="qq-web">
                Q
            </div>
            <div class="rail-nav">
                <button v-for="tab in tabs" :key="tab.id" class="rail-button"
                    :class="{'is-active': view === tab.id}" :aria-label="tab.label"
                    :aria-current="view === tab.id ? 'page' : undefined" @click="changeView(tab.id)">
                    <span class="rail-icon"><MdIcon :name="tab.icon" /><i v-if="tab.id === 'recent' && contacts.newMsgCount" /></span>
                    <span class="rail-label">{{ tab.label }}</span>
                </button>
            </div>
            <div class="md-rail-space rail-spacer" />
            <button class="md-account-button" aria-label="账号与设置" title="账号与设置"
                :aria-expanded="accountMenu"
                @click="accountMenu = !accountMenu">
                <img class="md-account" :src="avatar(auth.loginInfo.uin)" :alt="auth.loginInfo.nickname || '我的账号'">
            </button>
        </nav>
        <div v-if="accountMenu" class="md-context-mask" @click.self="accountMenu = false">
            <div class="md-dialog" role="dialog" aria-modal="true"
                aria-label="账号与设置">
                <h3>{{ auth.loginInfo.nickname }}</h3>
                <div class="md-appearance-label">
                    外观
                </div>
                <div class="md-appearance-options" role="radiogroup" aria-label="外观">
                    <button v-for="option in themeOptions" :key="option.id" role="radio"
                        :aria-checked="simple.theme === option.id" @click="setTheme(option.id)">
                        {{ option.label }}
                    </button>
                </div>
                <button class="md-action" @click="accountMenu = false; $emit('advanced')">
                    <MdIcon name="settings" />连接与设置
                </button>
                <button class="md-action" @click="accountMenu = false; about = true">
                    关于与许可
                </button>
                <button class="md-action" @click="accountMenu = false">
                    关闭
                </button>
            </div>
        </div>
        <div v-if="about" class="md-context-mask" @click.self="about = false">
            <div class="md-dialog" role="dialog" aria-modal="true"
                aria-label="关于 qq-web">
                <AboutPan /><button class="md-action" @click="about = false">
                    关闭
                </button>
            </div>
        </div>
        <aside class="md-sidebar conversation-pane" aria-label="会话与联系人">
            <header class="md-list-title pane-heading">
                <div>
                    <h1>
                        <button v-if="collectionOpen" class="md-icon" aria-label="返回聊天"
                            @click="collectionOpen = false">
                            <MdIcon name="back" />
                        </button>{{ title }}
                    </h1><span>{{ subtitle }}</span>
                </div><button class="md-icon" aria-label="刷新会话与联系人" title="刷新"
                    @click="refreshContacts">
                    <MaterialLoader v-if="contacts.pendingLists.size" label="正在读取联系人" :size="22" /><MdIcon v-else name="refresh" />
                </button>
            </header>
            <label class="md-search search-box"><MdIcon :name="'magnifying-glass'" /><input v-model="search" aria-label="搜索聊天、好友或群" placeholder="搜索聊天、好友或群"><button v-if="search" class="md-icon" aria-label="清空搜索"
                @click="search = ''"><MdIcon :name="'xmark'" /></button></label>
            <div v-if="view === 'recent' && !collectionOpen" class="md-filters" aria-label="聊天筛选">
                <button v-for="filter in filters" :key="filter.id" :class="{active: recentFilter === filter.id}"
                    @click="recentFilter = filter.id">
                    {{ filter.label }}
                </button>
            </div>
            <div v-if="view === 'contacts'" class="md-filters" aria-label="联系人分类">
                <button :class="{active: contactKind === 'friends'}" @click="contactKind = 'friends'">
                    好友
                </button>
                <button :class="{active: contactKind === 'groups'}" @click="contactKind = 'groups'">
                    群聊
                </button>
            </div>
            <div v-if="contacts.pendingLists.size" class="md-list-loading" role="status">
                <MaterialLoader label="正在读取联系人" :size="24" /><span>正在读取联系人…</span>
            </div>
            <MaterialError v-if="contacts.listError" class="md-list-error" :message="contacts.listError"
                retry @retry="refreshContacts" />
            <div class="md-list-scroll conversation-list">
                <button v-if="view === 'recent' && !collectionOpen && !search && boxContacts.length" class="md-box-entry" @click="collectionOpen = true">
                    <span class="md-box-icon"><MdIcon :name="'box-archive'" /></span><span><strong>群收纳盒</strong><small>{{ boxContacts.length }} 个群 · {{ boxUnread ? `${boxUnread} 个群有新消息` : '集中收纳，不打扰聊天' }}</small></span><MdIcon :name="'chevron-right'" />
                </button>
                <template v-for="section in sections" :key="section.id">
                    <button v-if="section.title" class="md-section" :aria-expanded="!collapsed[section.id] || !!search"
                        @click="collapsed[section.id] = !collapsed[section.id]">
                        <MdIcon :name="collapsed[section.id] && !search ? 'chevron-right' : 'chevron-down'" /><span>{{ section.title }}</span><small>{{ section.items.length }}</small>
                    </button>
                    <div v-if="!collapsed[section.id] || search">
                        <button v-for="item in section.items" :id="`user-${item.user_id || item.group_id}`" :key="keyOf(item)"
                            v-menu.prevent.stop="event => openContext(event,item)" class="md-contact conversation-item" :class="{selected: selected(item), 'is-active': selected(item)}"
                            :aria-label="`${nameOf(item)}，${item.user_id ? '好友' : '群聊'}，打开会话`" @click="open(item)" @keydown.shift.f10.prevent="openContext($event,item)">
                            <img :src="item.user_id ? avatar(item.user_id) : groupAvatar(item.group_id)" alt="" loading="lazy"><span class="md-contact-copy"><span><strong>{{ nameOf(item) }}</strong><time>{{ formatTime(item.time) }}</time></span><span><small>{{ preview(item) }}</small><i v-if="item.new_msg" class="md-unread" /><MdIcon v-else-if="pinned(item)" :name="'thumbtack'" /></span></span>
                        </button>
                    </div>
                </template>
                <div v-if="!contacts.pendingLists.size && !sections.some(s => s.items.length)" class="md-list-empty">
                    <MdIcon :name="search ? 'magnifying-glass' : 'comments'" /><p>{{ search ? '没有找到匹配的会话' : collectionOpen ? '收纳盒还是空的' : '这里还没有会话' }}</p><small>{{ search ? '试试名字、备注或 QQ 号' : '从好友或群聊中选择一个，开始聊天' }}</small>
                </div>
            </div>
            <footer class="md-list-footer">
                <i :class="{online: login.status}" />{{ login.status ? '已连接' : '连接已断开' }}<span>{{ auth.loginInfo.nickname }}</span>
            </footer>
        </aside>
        <main class="md-main chat-pane">
            <Chat v-if="chat.chatInfo.show.id" @back="simple.mobileChat = false" /><div v-else class="md-welcome">
                <div><MdIcon :name="'comments'" /></div><h2>让对话简单一点</h2><p>选一个聊天，接着说。</p><span>好友、群聊和收纳盒，各在其位。</span>
            </div>
        </main>
        <ContextMenu v-if="context" :anchor="contextAnchor" :label="`${nameOf(context)}的操作`"
            @close="context = null">
            <button class="md-action" role="menuitem"
                @click="pin(context)">
                <MdIcon name="thumbtack" />{{ pinned(context) ? '取消置顶' : '置顶' }}
            </button><button v-if="!context.user_id" class="md-action" role="menuitem"
                @click="simple.setBox(context.group_id,!boxed(context)); context = null">
                <MdIcon :name="'box-archive'" />{{ boxed(context) ? '移出收纳盒' : '移入收纳盒' }}
            </button><button class="md-action" role="menuitem" @click="open(context); context = null">
                打开聊天
            </button>
        </ContextMenu>
    </div>
</template>
<script setup lang="ts">
import MdIcon from './Icon.vue';
import AboutPan from '@renderer/components/AboutPan.vue';
import { computed, ref, watch, onMounted, onUnmounted } from 'vue';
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
import {vMenu} from '@renderer/function/utils/appUtil';
import MaterialLoader from '@renderer/components/MaterialLoader.vue';
import MaterialError from '@renderer/components/MaterialError.vue';
import './workspace.css';
import './shared/base.css';
import './shared/material.css';
import './wechat-adapter.css';
import {mountMaterialRipple} from './material';
const emit = defineEmits<{
    open: [
        value: any
    ];
    advanced: [
    ];
}>();
const contacts = useContactStore(), auth = useAuthStore(), chat = useChatStore(), settings = useSettingsStore(), simple = useSimpleStore();
const tabs = [{ id: 'recent', label: '聊天', icon: 'chat' }, { id: 'contacts', label: '联系人', icon: 'users' }];
const filters = [{ id: 'all', label: '全部' }, { id: 'unread', label: '未读' }, { id: 'user', label: '私聊' }, { id: 'group', label: '群聊' }];
const view = ref('recent'), recentFilter = ref('all'), search = ref(''), collapsed = ref<Record<string, boolean>>({}), context = ref<any>(null);
const contextAnchor=ref({x:0,y:0}), about=ref(false);
function openContext(event:any,item:any){const rect=event.target?.getBoundingClientRect();contextAnchor.value={x:event.x??rect?.left??8,y:event.y??rect?.bottom??8};context.value=item;}
const collectionOpen = ref(false), contactKind = ref('friends'), accountMenu = ref(false);
function changeView(next: string) { view.value = next; collectionOpen.value = false; }
const osDark = ref(matchMedia('(prefers-color-scheme: dark)').matches);
const media = matchMedia('(prefers-color-scheme: dark)');
const mediaChange = () => { osDark.value = media.matches; };
const appearance = computed(() => simple.theme === 'system' ? osDark.value ? 'dark' : 'light' : simple.theme);
const themeOptions = [{id:'light',label:'浅色'}, {id:'dark',label:'深色'}, {id:'system',label:'跟随系统'}];
const title = computed(() => collectionOpen.value ? '群收纳盒' : view.value === 'contacts' ? '联系人' : '聊天');
const subtitle = computed(() => collectionOpen.value ? '收纳盒内的群，单独放在这里' : view.value === 'contacts' ? '好友和群聊' : '最近的消息，都在这里');
const all = computed<any[]>(() => contacts.userList);
const sessions = computed(() => {
    const map = new Map<string, any>();
    for (const item of [...contacts.userList.filter(x => pinned(x)), ...contacts.baseOnMsgList.values()])
        map.set(keyOf(item), { ...all.value.find(x => keyOf(x) === keyOf(item)), ...item });
    return [...map.values()].sort((a, b) => Number(pinned(b)) - Number(pinned(a)) || Number(b.time || 0) - Number(a.time || 0));
});
const groups = computed(() => all.value.filter(x => x.group_id && !x.user_id));
const boxContacts = computed(() => groups.value.filter(boxed));
const boxUnread = computed(() => sessions.value.filter(x => boxed(x) && x.new_msg).length);
function match(item: any) { const q = search.value.trim().toLowerCase(); return !q || `${item.nickname || ''} ${item.remark || ''} ${item.group_name || ''} ${item.user_id || item.group_id}`.toLowerCase().includes(q); }
const sections = computed(() => {
    if (view.value === 'recent' && collectionOpen.value)
        return [{ id: 'box', title: '', items: boxContacts.value.filter(match) }];
    if (view.value === 'recent') {
        const visible = sessions.value.filter(x => !boxed(x) && match(x) && (recentFilter.value === 'all' || recentFilter.value === 'unread' && x.new_msg || recentFilter.value === 'user' && x.user_id || recentFilter.value === 'group' && !x.user_id));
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
    return items;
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
let removeRipple = () => {};
onMounted(() => { removeRipple = mountMaterialRipple(document.querySelector('.qq-workspace')!); document.title = 'qq-web'; try {
    const saved = localStorage.getItem('qq-appearance');
    if (saved && ['system', 'light', 'dark'].includes(saved))
        simple.theme = saved;
}
catch { /* defaults */ } media.addEventListener('change', mediaChange); document.addEventListener('keydown', escape); });
onUnmounted(() => { removeRipple(); media.removeEventListener('change', mediaChange); document.removeEventListener('keydown', escape); });
</script>
