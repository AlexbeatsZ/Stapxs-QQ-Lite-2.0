import {createAttachmentReferences, attachmentOccurrences, buildSendPlan, attachmentCompletion} from './shared/composer.js';
export {bracketEdit} from './shared/composer.js';
export const attachmentReference = createAttachmentReferences();
export type Attachment = {
    id: string;
    file: File;
    token: string;
    url?: string;
};
export type PlanStep = {
    kind: 'text';
    text: string;
} | {
    kind: 'file';
    attachment: Attachment;
};
// Vue keeps attachment metadata; the shared WeChat composer owns text semantics.
const reference = (attachment: Attachment) => attachment.token;
export function occurrences(text: string, files: Attachment[]) {
    return attachmentOccurrences(text, files, reference).map(({file, ...hit}) => ({...hit, attachment:file}));
}
export function buildPlan(text: string, files: Attachment[]): PlanStep[] {
    return buildSendPlan(text, files, reference).map(step => step.kind === 'text' ? step : {kind:'file', attachment:step.file});
}
export function completion(text: string, caret: number, files: Attachment[]) {
    // Shared completion searches the filename as well as the token.
    const candidates = files.map(attachment => ({...attachment, name:attachment.file.name}));
    const result = attachmentCompletion(text, caret, candidates, reference);
    if (!result) return null;
    return {...result, options:result.options.map(option => files.find(file => file.id === option.file.id)!)};
}
export function nativeBox(value: Record<string, any>): boolean | undefined {
    for (const key of ['is_in_group_box', 'isInGroupBox', 'in_group_box', 'is_in_box', 'isInBox']) {
        if (typeof value[key] === 'boolean')
            return value[key];
        if (value[key] === 0 || value[key] === 1)
            return value[key] === 1;
    }
    return undefined;
}
export function isBoxed(value: Record<string, any>, overrides: Record<string, boolean>) {
    if (!value.group_id || value.user_id)
        return false;
    const override = overrides[String(value.group_id)];
    return typeof override === 'boolean' ? override : nativeBox(value) === true;
}
export function sessionKey(value: {
    id: string | number;
    type: string;
}) { return `${value.type}:${value.id}`; }
export function messageRuns(rows: any[]) {
    const result: {
        key: string;
        rows: any[];
        sender: any;
        notice: boolean;
    }[] = [];
    const day = (time: number) => Math.floor((Number(time) + 8 * 3600) / 86400);
    for (const row of rows) {
        const previous = result.at(-1), last = previous?.rows.at(-1);
        const notice = !['message', 'message_sent'].includes(row.post_type) || !row.message?.length;
        if (!notice && previous && !previous.notice && String(last.sender?.user_id) === String(row.sender?.user_id)
            && Number(row.time) - Number(last.time) <= 600 && Number(row.time) >= Number(last.time) && day(row.time) === day(last.time)) {
            previous.rows.push(row);
        }
        else
            result.push({ key: String(row.fake_message_id ?? row.message_id ?? `notice-${result.length}`), rows: [row], sender: row.sender, notice });
    }
    return result;
}
export function visibleOutbox(rows: any[], outbox: any[]) {
    const ids = new Set(rows.map(row => String(row.message_id)));
    return outbox.filter(row => row.simple_status !== 'sent' || !row.confirmed_id || !ids.has(String(row.confirmed_id)));
}
