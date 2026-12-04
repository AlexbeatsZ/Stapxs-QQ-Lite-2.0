<template>
    <div class="md-composer-area" @dragover.prevent="dragging = true" @dragleave.self="dragging = false"
        @drop.prevent="drop">
        <div v-if="dragging" class="md-drop-hint" @dragleave="dragging = false">
            松开以添加图片或文件
        </div>
        <div v-if="draft.reply" class="md-reply-bar">
            <MdIcon :name="'reply'" /><span><strong>回复 {{ draft.reply.sender?.card || draft.reply.sender?.nickname }}</strong><small>{{ draft.reply.raw_message || draft.reply.message?.find((m:any)=>m.type === 'text')?.text || '消息' }}</small></span><button class="md-icon" aria-label="取消回复" @click="draft.reply = undefined">
                <MdIcon :name="'xmark'" />
            </button>
        </div>
        <div v-if="draft.files.length" class="md-attachments" aria-label="待发送附件">
            <div v-for="a in draft.files" :key="a.id" class="md-attachment">
                <button class="md-attachment-insert" :aria-label="`插入 ${a.token}`" @click="insert(a.token)">
                    <img v-if="a.url" :src="a.url" :alt="a.file.name"><MdIcon v-else :name="'file-lines'" /><span><strong>{{ a.token }}</strong><small>{{ a.file.name }}</small></span>
                </button><button class="md-icon" :aria-label="`移除 ${a.file.name}`" @click="remove(a)">
                    <MdIcon :name="'xmark'" />
                </button>
            </div>
        </div>
        <div v-if="emojiOpen" class="md-emoji-grid" aria-label="表情">
            <button v-for="emoji in emojis" :key="emoji" :aria-label="emoji"
                @pointerdown.prevent @click="insert(emoji);emojiOpen=false">
                {{ emoji }}
            </button>
        </div>
        <div class="md-compose-shell">
            <button class="md-icon" aria-label="添加图片或文件" title="添加图片或文件"
                @click="picker?.click()">
                <MdIcon :name="'paperclip'" />
            </button>
            <button class="md-icon md-emoji-button" aria-label="插入表情" title="表情"
                :aria-expanded="emojiOpen" @click="emojiOpen=!emojiOpen">
                <MdIcon name="smile" />
            </button>
            <div class="md-editor-shell">
                <pre ref="highlight" class="md-input-highlight" aria-hidden="true" /><textarea id="main-input-ex" ref="input" v-model="draft.text"
                    aria-label="消息内容" rows="1" placeholder="输入消息"
                    :disabled="muted" @paste="paste" />
            </div>
            <button class="md-send" aria-label="发送消息" title="发送 · Enter，换行 · Shift+Enter"
                :disabled="muted || busy || !hasContent" @click="submit">
                <MaterialLoader v-if="busy" label="正在发送" /><MdIcon v-else :name="'arrow-up'" />
            </button>
        </div>
        <div id="qq-attachment-options" ref="popup" class="md-completions reference-suggestions"
            role="listbox" aria-label="附件引用补全" hidden />
        <p class="md-composer-hint">
            {{ muted ? '当前会话已被禁言' : error || (busy ? '正在发送，你可以继续编辑下一条消息' : 'Enter 发送 · Shift+Enter 换行') }}
        </p>
        <input ref="picker" class="md-file-input" type="file"
            multiple aria-label="选择附件" @change="picked">
    </div>
</template>
<script setup lang="ts">
import MdIcon from './Icon.vue';
import { computed, nextTick, ref, watch, onMounted, onUnmounted } from 'vue';
import { useChatStore } from '@renderer/state/chat';
import { useAuthStore } from '@renderer/state/auth';
import { useContactStore } from '@renderer/state/contact';
import { updateBaseOnMsgList, getMsgRawTxt } from '@renderer/function/utils/msgUtil';
import { useSimpleStore } from './state';
import { buildPlan, sessionKey, attachmentReference, type Attachment } from './model';
import { executions, prepare, execute } from './transport';
import MaterialLoader from '@renderer/components/MaterialLoader.vue';
import {createComposerEditor, type ComposerEditor} from './shared/editor.js';
const chats = useChatStore(), auth = useAuthStore(), simple = useSimpleStore(), contacts = useContactStore();
const key = computed(() => `${auth.loginInfo.uin}:${sessionKey(chats.chatInfo.show)}`);
const draft = computed(() => simple.draft(key.value));
const input = ref<HTMLTextAreaElement>(), highlight = ref<HTMLElement>(), picker = ref<HTMLInputElement>(), popup = ref<HTMLElement>();
const emojis = ['😀', '😂', '🥹', '😊', '😍', '😎', '🤔', '😭', '👍', '👏', '🙏', '🤝', '❤️', '🎉', '✅', '🌹'];
const emojiOpen = ref(false);
const dragging = ref(false), error = ref('');
const busyKeys = ref(new Set<string>());
const busy = computed(() => busyKeys.value.has(key.value)), muted = computed(() => Number(chats.chatInfo.info.me_info.shut_up_timestamp) > Date.now() / 1000);
const hasContent = computed(() => !!draft.value.text.trim() || draft.value.files.length > 0);
let editor: ComposerEditor | undefined;
function changed() {
    if (input.value) {
        draft.value.text = input.value.value;
        input.value.style.height = 'auto';
        input.value.style.height = `${Math.min(input.value.scrollHeight, 160)}px`;
    }
    editor?.refresh();
}
function insert(text: string) {
    if (editor) editor.insert(text);
    else draft.value.text += text;
}
onMounted(() => {
    editor = createComposerEditor({input:input.value!, highlight:highlight.value!, popup:popup.value!,
        files:() => draft.value.files.map(attachment => ({...attachment, name:attachment.file.name})),
        reference:attachment => attachment.token, onChange:changed,
        onSubmit:() => {void submit();}, onError:message => {error.value = message;}});
    editor.refresh();
});
function add(files: File[]) { for (const file of files) {
    if (!file.size) {
        error.value = '空文件不能发送';
        continue;
    }
    const image = file.type.startsWith('image/');
    const a: Attachment = { id: crypto.randomUUID(), file, token: attachmentReference(file), url: image ? URL.createObjectURL(file) : undefined };
    draft.value.files.push(a);
    insert(a.token);
} nextTick(() => input.value?.focus()); }
function picked(event: Event) { add(Array.from((event.target as HTMLInputElement).files || [])); (event.target as HTMLInputElement).value = ''; }
function paste(event: ClipboardEvent) { const files = Array.from(event.clipboardData?.files || []); if (files.length) {
    event.preventDefault();
    const text = event.clipboardData?.getData('text/plain');
    if (text)
        insert(text);
    add(files);
} }
function drop(event: DragEvent) { dragging.value = false; const items = Array.from(event.dataTransfer?.items || []); if (items.some(x => x.webkitGetAsEntry?.()?.isDirectory))
    error.value = '暂不支持文件夹，请选择文件'; add(Array.from(event.dataTransfer?.files || []).filter(f => f.size > 0)); }
function remove(a: Attachment) { draft.value.text = draft.value.text.split(a.token).join(''); draft.value.files = draft.value.files.filter(x => x.id !== a.id); if (a.url)
    URL.revokeObjectURL(a.url); nextTick(changed); }
async function submit() {
    if (!hasContent.value || busy.value || muted.value)
        return;
    const target = { ...chats.chatInfo.show }, targetKey = key.value, account = String(auth.loginInfo.uin), captured = { text: draft.value.text, files: [...draft.value.files], reply: draft.value.reply }, map = auth.jsonMap;
    const plan = buildPlan(captured.text, captured.files), work = executions(plan), prepared = new Map<string, string>();
    if (!work.length)
        return;
    const started = Date.now() / 1000;
    const rows = work.map((step, index) => ({ message_id: crypto.randomUUID(), fake_message_id: crypto.randomUUID(), time: started + index / 1000, post_type: 'message', message_type: target.type, group_id: target.type === 'group' ? target.id : undefined, user_id: target.type === 'user' ? target.id : undefined, sender: { user_id: auth.loginInfo.uin, nickname: auth.loginInfo.nickname }, message: step.kind === 'message' ? step.segments : [{ type: 'file', name: step.attachment.file.name, file: step.attachment.file.name, size: step.attachment.file.size }], simple_key: targetKey, simple_status: 'queued', simple_error: '', progress: 0 }));
    simple.outbox.push(...rows);
    simple.resetDraft(targetKey);
    busyKeys.value.add(targetKey);
    error.value = '';
    nextTick(() => { if (key.value === targetKey)
        changed(); });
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
watch(key, () => { emojiOpen.value = false; error.value = ''; editor?.close(); nextTick(() => { if (input.value) {
    input.value.value = draft.value.text;
    changed();
} }); });
watch(() => draft.value, () => nextTick(() => { if (input.value) {
    input.value.style.height = 'auto';
    input.value.style.height = `${Math.min(input.value.scrollHeight, 160)}px`;
} }));
onUnmounted(() => { editor?.destroy(); });
</script>
