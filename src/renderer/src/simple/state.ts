import { defineStore } from 'pinia';
import { reactive, ref } from 'vue';
import {createConversationVisibility} from './shared/conversation-visibility.js';
import type { Attachment } from './model';
export type Draft = {
    text: string;
    files: Attachment[];
    reply?: any;
};
export const useSimpleStore = defineStore('simple-workspace', () => {
    const visibility = createConversationVisibility(localStorage, 'qq-hidden-conversations');
    const hiddenRevision = ref(0);
    const drafts = reactive(new Map<string, Draft>());
    const outbox = ref<any[]>([]);
    const overrides = ref<Record<string, boolean>>({});
    const nativeSessions = ref<Record<string, {
        pinned?: boolean;
        boxed?: boolean;
    }>>({});
    const nativeStatus = ref<'loading' | 'ready' | 'unsupported' | 'error'>('loading');
    const nativeError = ref('');
    const mobileChat = ref(false);
    const theme = ref('system');
    let account = '';
    function loadAccount(id: string) {
        if (account === id)
            return;
        account = id;
        visibility.account(id);
        hiddenRevision.value++;
        nativeSessions.value = {};
        nativeStatus.value = 'loading';
        overrides.value = {};
        try {
            overrides.value = JSON.parse(localStorage.getItem(`qq-box:${id}`) || '{}');
        }
        catch { /* empty preference */ }
    }
    function setBox(id: number | string, boxed: boolean) {
        overrides.value = { ...overrides.value, [String(id)]: boxed };
        try {
            localStorage.setItem(`qq-box:${account}`, JSON.stringify(overrides.value));
        }
        catch { /* tab still works */ }
    }
    function hideConversation(item: any) { visibility.hide(item); hiddenRevision.value++; }
    function showConversation(id: string) { visibility.show(id); hiddenRevision.value++; }
    function conversationHidden(item: any) { void hiddenRevision.value; return visibility.isHidden(item); }
    function draft(key: string) {
        if (!drafts.has(key))
            drafts.set(key, { text: '', files: [] });
        return drafts.get(key)!;
    }
    function resetDraft(key: string) { drafts.set(key, { text: '', files: [] }); }
    return { hideConversation, showConversation, conversationHidden, drafts, outbox, nativeSessions, nativeStatus, nativeError, overrides, mobileChat, theme, loadAccount, setBox, draft, resetDraft };
});
