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
                <pre ref="highlight" class="md-input-highlight" aria-hidden="true"><template v-for="(part,index) in parts" :key="index"><mark v-if="part.token">{{ part.text }}</mark><template v-else>{{ part.text }}</template></template>{{ '\n' }}</pre><textarea id="main-input-ex" ref="input" v-model="draft.text"
                    aria-label="消息内容" role="combobox" aria-autocomplete="list"
                    aria-haspopup="listbox" :aria-expanded="!!suggestions" aria-controls="qq-attachment-options"
                    :aria-activedescendant="suggestions?.options.length ? `qq-option-${active}` : undefined" rows="1" placeholder="发消息…"
                    :disabled="muted" @input="changed" @scroll="syncScroll"
                    @click="refresh" @keyup="refresh" @keydown="keyDown"
                    @beforeinput="beforeInput" @paste="paste" @compositionstart="composing = true"
                    @compositionend="composing = false; changed()" />
            </div>
            <button class="md-send" aria-label="发送消息" title="发送 · Enter，换行 · Shift+Enter"
                :disabled="muted || busy || !hasContent" @click="submit">
                <MaterialLoader v-if="busy" label="正在发送" /><MdIcon v-else :name="'arrow-up'" />
            </button>
        </div>
        <div v-if="suggestions" id="qq-attachment-options" class="md-completions"
            role="listbox" aria-label="附件引用">
            <button v-for="(a,index) in suggestions.options" :id="`qq-option-${index}`" :key="a.id"
                role="option" :aria-selected="active === index" @pointerdown.prevent
                @click="choose(index)">
                <MdIcon :name="a.url?'image':'file-lines'" /><span><strong>{{ a.token }}</strong><small>{{ a.file.name }}</small></span>
            </button><p v-if="!suggestions.options.length">
                {{ draft.files.length ? '没有匹配的附件' : '先添加图片或文件，即可插入引用' }}
            </p><small>↑↓ 选择 · Enter / Tab 插入 · Esc 关闭</small>
        </div>
        <p class="md-composer-hint">
            {{ muted ? '当前会话已被禁言' : error || (busy ? '正在发送，你可以继续编辑下一条消息' : 'Enter 发送 · Shift+Enter 换行') }}
        </p>
        <input ref="picker" class="md-file-input" type="file"
            multiple aria-label="选择附件" @change="picked">
    </div>
</template>
<script setup lang="ts">
import MdIcon from './Icon.vue';
import { computed, nextTick, ref, watch, onUnmounted } from 'vue';
import { useChatStore } from '@renderer/state/chat';
import { useAuthStore } from '@renderer/state/auth';
import { useContactStore } from '@renderer/state/contact';
import { updateBaseOnMsgList, getMsgRawTxt } from '@renderer/function/utils/msgUtil';
import { useSimpleStore } from './state';
import { buildPlan, completion, bracketEdit, occurrences, sessionKey, type Attachment } from './model';
import { executions, prepare, execute } from './transport';
import MaterialLoader from './MaterialLoader.vue';
const chats = useChatStore(), auth = useAuthStore(), simple = useSimpleStore(), contacts = useContactStore();
const key = computed(() => `${auth.loginInfo.uin}:${sessionKey(chats.chatInfo.show)}`);
const draft = computed(() => simple.draft(key.value));
const input = ref<HTMLTextAreaElement>(), highlight = ref<HTMLElement>(), picker = ref<HTMLInputElement>();
const emojis = ['😀', '😂', '🥹', '😊', '😍', '😎', '🤔', '😭', '👍', '👏', '🙏', '🤝', '❤️', '🎉', '✅', '🌹'];
const emojiOpen = ref(false);
const dragging = ref(false), composing = ref(false), active = ref(0), error = ref(''), dismissed = ref('');
const busyKeys = ref(new Set<string>());
const busy = computed(() => busyKeys.value.has(key.value)), muted = computed(() => Number(chats.chatInfo.info.me_info.shut_up_timestamp) > Date.now() / 1000);
const hasContent = computed(() => !!draft.value.text.trim() || draft.value.files.length > 0);
const caret = ref(0);
const suggestions = computed(() => dismissed.value === `${key.value}:${draft.value.text}:${caret.value}` || composing.value ? null : completion(draft.value.text, caret.value, draft.value.files));
const parts = computed(() => { const result: {
    text: string;
    token: boolean;
}[] = []; let pos = 0; for (const hit of occurrences(draft.value.text, draft.value.files)) {
    result.push({ text: draft.value.text.slice(pos, hit.start), token: false }, { text: draft.value.text.slice(hit.start, hit.end), token: true });
    pos = hit.end;
} result.push({ text: draft.value.text.slice(pos), token: false }); return result; });
let sequence = 0, applying = false;
function syncScroll() { if (input.value && highlight.value) {
    highlight.value.scrollTop = input.value.scrollTop;
    highlight.value.scrollLeft = input.value.scrollLeft;
} }
function refresh() { caret.value = input.value?.selectionStart || 0; if (active.value >= (suggestions.value?.options.length || 0))
    active.value = 0; syncScroll(); }
function changed() { if (input.value) {
    draft.value.text = input.value.value;
    input.value.style.height = 'auto';
    input.value.style.height = `${Math.min(input.value.scrollHeight, 160)}px`;
} dismissed.value = ''; refresh(); }
function apply(edit: {
    from: number;
    to: number;
    insert: string;
    anchor: number;
    head: number;
}) { const el = input.value; if (!el)
    return; applying = true; try {
    el.focus();
    el.setSelectionRange(edit.from, edit.to);
    if (edit.insert || edit.from !== edit.to) {
        if (!document.execCommand('insertText', false, edit.insert))
            el.setRangeText(edit.insert, edit.from, edit.to, 'end');
    }
    el.setSelectionRange(edit.anchor, edit.head);
    changed();
}
finally {
    applying = false;
} }
function insert(text: string) { const from = input.value?.selectionStart ?? draft.value.text.length, to = input.value?.selectionEnd ?? from; apply({ from, to, insert: text, anchor: from + text.length, head: from + text.length }); }
function choose(index: number) { const options = suggestions.value, a = options?.options[index]; if (!options || !a)
    return; apply({ from: options.from, to: options.to, insert: a.token, anchor: options.from + a.token.length, head: options.from + a.token.length }); dismissed.value = `${key.value}:${draft.value.text}:${caret.value}`; }
function beforeInput(event: InputEvent) { if (applying || composing.value || event.isComposing || !event.cancelable)
    return; const pressed = event.inputType === 'insertText' ? event.data : event.inputType === 'deleteContentBackward' ? 'Backspace' : null; const el = input.value; if (!pressed || !el)
    return; const edit = bracketEdit(el.value, el.selectionStart, el.selectionEnd, pressed); if (edit) {
    event.preventDefault();
    apply(edit);
} }
function keyDown(event: KeyboardEvent) { if (event.isComposing || composing.value || event.keyCode === 229)
    return; if (suggestions.value) {
    if (['ArrowUp', 'ArrowDown'].includes(event.key)) {
        event.preventDefault();
        const length = suggestions.value.options.length;
        active.value = length ? (active.value + (event.key === 'ArrowDown' ? 1 : -1) + length) % length : 0;
        return;
    }
    if (event.key === 'Enter' || event.key === 'Tab') {
        event.preventDefault();
        choose(active.value);
        return;
    }
    if (event.key === 'Escape') {
        event.preventDefault();
        dismissed.value = `${key.value}:${draft.value.text}:${caret.value}`;
        return;
    }
} if (event.key === 'Enter' && !event.shiftKey && !event.ctrlKey && !event.altKey && !event.metaKey) {
    event.preventDefault();
    void submit();
} }
function add(files: File[]) { for (const file of files) {
    if (!file.size) {
        error.value = '空文件不能发送';
        continue;
    }
    const image = file.type.startsWith('image/');
    const a: Attachment = { id: crypto.randomUUID(), file, token: `[[${image ? 'picture' : 'file'} ${String(++sequence).padStart(2, '0')}]]`, url: image ? URL.createObjectURL(file) : undefined };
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
watch(key, () => { emojiOpen.value = false; error.value = ''; dismissed.value = ''; nextTick(() => { if (input.value) {
    input.value.value = draft.value.text;
    changed();
} }); });
watch(() => draft.value, () => nextTick(() => { if (input.value) {
    input.value.style.height = 'auto';
    input.value.style.height = `${Math.min(input.value.scrollHeight, 160)}px`;
} }));
onUnmounted(() => { });
</script>
