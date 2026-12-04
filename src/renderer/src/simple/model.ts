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
export function occurrences(text: string, files: Attachment[]) {
    const found: {
        start: number;
        end: number;
        attachment: Attachment;
    }[] = [];
    for (const attachment of files) {
        let start = text.indexOf(attachment.token);
        while (start >= 0) {
            found.push({ start, end: start + attachment.token.length, attachment });
            start = text.indexOf(attachment.token, start + attachment.token.length);
        }
    }
    return found.sort((a, b) => a.start - b.start);
}
export function buildPlan(text: string, files: Attachment[]): PlanStep[] {
    const steps: PlanStep[] = [], used = new Set<string>();
    let cursor = 0;
    const append = (value: string) => { if (value.trim())
        steps.push({ kind: 'text', text: value }); };
    for (const hit of occurrences(text, files)) {
        append(text.slice(cursor, hit.start));
        steps.push({ kind: 'file', attachment: hit.attachment });
        used.add(hit.attachment.id);
        cursor = hit.end;
    }
    append(text.slice(cursor));
    for (const attachment of files)
        if (!used.has(attachment.id))
            steps.push({ kind: 'file', attachment });
    return steps;
}
export function completion(text: string, caret: number, files: Attachment[]) {
    const match = text.slice(0, caret).match(/\[\[([^\]\r\n[]*)$/);
    if (!match)
        return null;
    const query = match[1].trim().toLowerCase();
    const suffix = text.slice(caret).match(/^[^\]\r\n[]*\]\]/)?.[0] || (text[caret] === ']' ? ']' : '');
    return { from: caret - match[0].length, to: caret + suffix.length,
        options: files.filter(a => !query || a.token.toLowerCase().includes(query) || a.file.name.toLowerCase().includes(query)) };
}
export function bracketEdit(text: string, from: number, to: number, key: string) {
    const pairs: Record<string, string> = { '(': ')', '[': ']', '{': '}' };
    if (pairs[key])
        return { from, to, insert: key + text.slice(from, to) + pairs[key], anchor: from + 1, head: to + 1 };
    if (from !== to)
        return null;
    if (key === 'Backspace' && from > 0 && pairs[text[from - 1]] === text[from])
        return { from: from - 1, to: from + 1, insert: '', anchor: from - 1, head: from - 1 };
    if (Object.values(pairs).includes(key) && text[from] === key)
        return { from, to: from, insert: '', anchor: from + 1, head: from + 1 };
    return null;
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
