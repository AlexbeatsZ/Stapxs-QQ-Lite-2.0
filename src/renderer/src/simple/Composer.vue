<template><div ref="composerRoot" class="composer-mount" /></template>
<script setup lang="ts">
import {createComposerUI} from './shared/composer-ui.js';
import {icon} from './shared/icons.js';
import {createFileDrop} from './shared/file-drop.js';
import { computed, nextTick, ref, watch, onMounted, onUnmounted } from 'vue';
import { useChatStore } from '@renderer/state/chat';
import { useAuthStore } from '@renderer/state/auth';
import { useContactStore } from '@renderer/state/contact';
import { updateBaseOnMsgList, getMsgRawTxt } from '@renderer/function/utils/msgUtil';
import { useSimpleStore } from './state';
import { recalls } from './recall';
import { buildPlan, sessionKey, attachmentReference, type Attachment } from './model';
import { executions, prepare, execute } from './transport';

import {createComposerEditor, type ComposerEditor} from './shared/editor.js';
import { v4 as uuid } from 'uuid';
import {Connector} from '@renderer/function/connect';
import {readSavedStickers} from './stickers';
const chats = useChatStore(), auth = useAuthStore(), simple = useSimpleStore(), contacts = useContactStore();
const key = computed(() => `${auth.loginInfo.uin}:${sessionKey(chats.chatInfo.show)}`);
const draft = computed(() => simple.draft(key.value));
const input = ref<HTMLTextAreaElement>(), highlight = ref<HTMLElement>(), picker = ref<HTMLInputElement>(), popup = ref<HTMLElement>();

const composerRoot=ref<HTMLElement>();
let composerUI:any,resize:ResizeObserver,fileDrop:any;
function updateComposer(){if(!composerUI)return;composerUI.update({busy:busy.value,muted:muted.value,hasContent:hasContent.value,unavailable:unavailable.value,error:error.value,reply:draft.value.reply?`回复 ${draft.value.reply.sender?.card||draft.value.reply.sender?.nickname||''}：${getMsgRawTxt(draft.value.reply)}`:null,onClearReply:()=>{draft.value.reply=undefined;updateComposer();}});composerUI.attachments(draft.value.files,(a:Attachment)=>a.token,remove);renderDraft();}
const error = ref('');
const busyKeys = ref(new Set<string>());
const busy = computed(() => busyKeys.value.has(key.value)), muted = computed(() => Number(chats.chatInfo.info.me_info.shut_up_timestamp) > Date.now() / 1000);
const unavailable=computed(()=>{const target=chats.chatInfo.show;const kind=target.type==='group'?'group':'friend';return contacts.readyLists.has(kind)&&!contacts.userList.some(item=>String(item.user_id||item.group_id)===String(target.id)&&(kind==='group'?!item.user_id:!!item.user_id))?(kind==='group'?'已退出群聊':'好友已删除'):'';});
const hasContent = computed(() => !!draft.value.text.trim() || draft.value.files.length > 0);
let editor: ComposerEditor | undefined;
function resizeInput() {
    if (!input.value) return;
    input.value.style.height = 'auto';
    input.value.style.height = `${Math.min(input.value.scrollHeight, 160)}px`;
}
// Programmatic draft changes flow to the DOM. Only native editing flows back.
function renderDraft() {
    if (!input.value) return;
    if (input.value.value !== draft.value.text) input.value.value = draft.value.text;
    resizeInput();
    editor?.refresh();
}
function changed() {
    if (input.value) draft.value.text = input.value.value;
    resizeInput();
    editor?.refresh();
}
function insert(text: string) {
    if (editor) editor.insert(text);
    else draft.value.text += text;
}
onMounted(() => {
    composerUI=createComposerUI(composerRoot.value!,{icon,onSubmit:()=>{void submit();},onFiles:add,onPaste:paste,onInsert:insert,onLoadStickers:loadStickers,onSticker:stageSticker});
    input.value=composerUI.input;highlight.value=composerUI.highlight;popup.value=composerUI.popup;picker.value=composerUI.picker;
    input.value!.value=draft.value.text;
    fileDrop=createFileDrop({canDrop:()=>!composerUI.form.inert&&!muted.value&&!unavailable.value&&!busy.value&&!document.querySelector('dialog[open],.md-context-menu')&&!!composerRoot.value?.getClientRects().length,onHint:()=>{},onDrop:({files,folders}:any)=>{add(files);if(folders)error.value='暂不支持文件夹，请选择文件';}});
    resize=new ResizeObserver(()=>{composerRoot.value?.closest<HTMLElement>('.chat-view')?.style.setProperty('--composer-height',`${composerUI.form.getBoundingClientRect().height+24}px`);});resize.observe(composerUI.form);
    editor = createComposerEditor({input:input.value!, highlight:highlight.value!, popup:popup.value!,
        files:() => draft.value.files.map(attachment => ({...attachment, name:attachment.file.name})),
        reference:attachment => attachment.token, onChange:changed,
        onSubmit:() => {void submit();}, onError:message => {error.value = message;}});
    editor.refresh();updateComposer();
});
async function loadStickers() {
    const account = String(auth.loginInfo.uin);
    const stickers = await readSavedStickers((name, params) => Connector.callRawApi(name, params), auth.jsonMap.roaming_stamp);
    if (String(auth.loginInfo.uin) !== account) throw new Error('账号已切换，请重新打开表情');
    return {account, stickers};
}
function stageSticker(sticker:{url:string;label:string}, account:string) {
    if (String(auth.loginInfo.uin) !== account) throw new Error('账号已切换，请重新打开表情');
    if (unavailable.value || muted.value) return;
    // QQ accepts its own saved HTTPS resource directly as a custom image.
    // Keep it in the ordered draft instead of fetching through browser CORS.
    const file = new File([], `${sticker.label}.gif`, {type:'image/gif'});
    draft.value.files.push({id:uuid(), file, token:attachmentReference(file), url:sticker.url, sourceUrl:sticker.url});
    insert(draft.value.files.at(-1)!.token);
}
function add(files: File[]) { if(unavailable.value)return; for (const file of files) {
    if (!file.size) {
        error.value = '空文件不能发送';
        continue;
    }
    const image = file.type.startsWith('image/');
    const a: Attachment = { id: uuid(), file, token: attachmentReference(file), url: image ? URL.createObjectURL(file) : undefined };
    draft.value.files.push(a);
    insert(a.token);
} nextTick(() => input.value?.focus()); }
function paste(event: ClipboardEvent) { const files = Array.from(event.clipboardData?.files || []); if (files.length) {
    event.preventDefault();
    const text = event.clipboardData?.getData('text/plain');
    if (text)
        insert(text);
    add(files);
} }
function remove(a: Attachment) { draft.value.text = draft.value.text.split(a.token).join(''); draft.value.files = draft.value.files.filter(x => x.id !== a.id); if (a.url)
    URL.revokeObjectURL(a.url); updateComposer(); }
async function submit() {
    if (!hasContent.value || busy.value || muted.value || unavailable.value)
        return;
    const target = { ...chats.chatInfo.show }, targetKey = key.value, account = String(auth.loginInfo.uin), captured = { text: draft.value.text, files: [...draft.value.files], reply: draft.value.reply }, map = auth.jsonMap;
    const plan = buildPlan(captured.text, captured.files), work = executions(plan), prepared = new Map<string, string>();
    if (!work.length)
        return;
    const started = Date.now() / 1000;
    const rows = work.map((step, index) => ({ message_id: uuid(), fake_message_id: uuid(), time: started + index / 1000, post_type: 'message', message_type: target.type, group_id: target.type === 'group' ? target.id : undefined, user_id: target.type === 'user' ? target.id : undefined, sender: { user_id: auth.loginInfo.uin, nickname: auth.loginInfo.nickname }, message: step.kind === 'message' ? step.segments : [{ type: 'file', name: step.attachment.file.name, file: step.attachment.file.name, size: step.attachment.file.size }], simple_key: targetKey, simple_status: 'queued', simple_error: '', progress: 0 }));
    simple.outbox.push(...rows);
    simple.resetDraft(targetKey);
    busyKeys.value.add(targetKey);
    error.value = '';
    // This native textarea is outside Vue's render tree. Consume it now, before
    // a scheduled callback can import the submitted value into the fresh draft.
    updateComposer();
    let index = 0;
    try {
        for (; index < work.length; index++) {
            const row = simple.outbox.find(x => x.message_id === rows[index].message_id)!, step = work[index];
            row.simple_status = 'sending';
            for (const piece of step.steps)
                if (piece.kind === 'file' && !prepared.has(piece.attachment.id))
                    prepared.set(piece.attachment.id, await prepare(piece.attachment, map, value => { row.progress = value; }));
            if (String(auth.loginInfo.uin) !== account)
                throw new Error('账号已切换，后续内容未发送');
            const id = await execute(step, target, map, prepared, index === 0 ? captured.reply : undefined);
            row.confirmed_id = id;
            row.simple_status = 'sent';
            recalls.observe(targetKey, row);
            const contact = contacts.baseOnMsgList.get(Number(target.id));
            if (contact && String(auth.loginInfo.uin) === account) {
                Object.assign(contact, { time: Date.now(), raw_msg: getMsgRawTxt(row), raw_msg_base: getMsgRawTxt(row) });
                contacts.baseOnMsgList.set(Number(target.id), contact);
                updateBaseOnMsgList();
            }
        }
    }
    catch (reason) {
        const row = simple.outbox.find(x => x.fake_message_id === rows[index]?.fake_message_id);
        if (row) {
            row.simple_status = 'failed';
            row.simple_error = reason instanceof Error ? reason.message : String(reason);
            if (/timeout|timed out|超时/i.test(row.simple_error))
                row.simple_error = '发送结果未确认，请先检查 QQ 聊天记录再恢复内容';
            const pending = work.slice(index).flatMap(x => x.steps);
            const files: Attachment[] = [];
            let text = '';
            for (const piece of pending) {
                if (piece.kind === 'text')
                    text += piece.text;
                else {
                    text += piece.attachment.token;
                    if (!files.some(a => a.id === piece.attachment.id))
                        files.push(piece.attachment);
                }
            }
            row.simple_recover = { text, files, reply: index === 0 ? captured.reply : undefined };
            row.simple_after = work.length - index - 1;
        }
        const omitted = new Set(rows.slice(index + 1).map(r => r.fake_message_id));
        simple.outbox = simple.outbox.filter(x => !omitted.has(x.fake_message_id));
    }
    finally {
        busyKeys.value.delete(targetKey);
    }
}
watch(key, () => { composerUI?.close(); error.value = ''; editor?.close(); renderDraft(); });
watch(() => [draft.value,draft.value.text,draft.value.files.length,draft.value.reply,busy.value,muted.value,unavailable.value,error.value], () => { updateComposer(); });
onUnmounted(() => { editor?.destroy();resize?.disconnect();fileDrop?.destroy();composerUI?.destroy(); });
</script>
