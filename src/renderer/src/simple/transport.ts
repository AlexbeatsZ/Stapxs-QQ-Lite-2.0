import { Connector } from '@renderer/function/connect';
import { sendMsgRaw } from '@renderer/function/utils/msgUtil';
import { uploadFileStream, arrayBufferToBase64, getOneBotResponseError } from '@renderer/function/utils/fileTransferUtil';
import type { Attachment, PlanStep } from './model';
import { v4 as uuid } from 'uuid';
export type Execution = {
    kind: 'message';
    segments: any[];
    steps: PlanStep[];
} | {
    kind: 'upload';
    attachment: Attachment;
    steps: PlanStep[];
};
export function executions(plan: PlanStep[]): Execution[] {
    const result: Execution[] = [];
    for (const step of plan) {
        if (step.kind === 'file' && !step.attachment.file.type.startsWith('image/')) {
            result.push({ kind: 'upload', attachment: step.attachment, steps: [step] });
            continue;
        }
        let tail = result.at(-1);
        if (!tail || tail.kind !== 'message') {
            tail = { kind: 'message', segments: [], steps: [] };
            result.push(tail);
        }
        tail.steps.push(step);
        tail.segments.push(step.kind === 'text' ? { type: 'text', text: step.text } : { type: 'image', file: step.attachment.url, url: step.attachment.url });
    }
    return result;
}
export async function prepare(attachment: Attachment, map: any, onProgress: (value: number) => void) {
    if (attachment.sourceUrl) return attachment.sourceUrl;
    const file = attachment.file, stream = map.file_upload_stream;
    if (stream?.name && file.size > 0) {
        try {
            return await uploadFileStream(file, { action: stream.name, streamId: uuid(), fileName: file.name, chunkSize: Math.min(Number(stream.chunk_size) || 4 * 1024 * 1024, 8 * 1024 * 1024), fileRetentionMs: 30 * 60 * 1000, chunkTimeoutMs: 60000, completeTimeoutMs: 10 * 60 * 1000 }, (action, params, timeout) => Connector.callRawApi(action, params, timeout), (loaded, total) => onProgress(total ? loaded / total : 0));
        }
        catch (error) {
            if (file.size > 8 * 1024 * 1024)
                throw error;
        }
    }
    if (file.size > 8 * 1024 * 1024)
        throw new Error('当前连接不支持大文件分块上传，请使用支持此功能的 QQ 后端');
    const value = 'base64://' + arrayBufferToBase64(await file.arrayBuffer());
    onProgress(1);
    return value;
}
export async function execute(execution: Execution, target: {
    id: any;
    type: string;
}, map: any, prepared: Map<string, string>, reply: any) {
    let response: any;
    if (execution.kind === 'upload') {
        const action = target.type === 'group' ? map.file_upload_stream?.group_name : map.file_upload_stream?.private_name;
        if (action) {
            response = await Connector.callRawApi(action, { group_id: target.type === 'group' ? target.id : undefined, user_id: target.type === 'user' ? target.id : undefined, file: prepared.get(execution.attachment.id), name: execution.attachment.file.name, upload_file: true }, 10 * 60 * 1000);
        }
        else
            response = await sendMsgRaw(String(target.id), target.type, [{ type: 'file', file: prepared.get(execution.attachment.id), name: execution.attachment.file.name }], false, 'sendMsgBack', true);
    }
    else {
        const segments = execution.steps.map(step => step.kind === 'text' ? { type: 'text', text: step.text } : { type: 'image', file: prepared.get(step.attachment.id), ...(step.attachment.sourceUrl ? {subType:1} : {}) });
        if (reply)
            segments.unshift({ type: 'reply', id: reply.message_id } as any);
        response = await sendMsgRaw(String(target.id), target.type, segments, false, 'sendMsgBack', true);
    }
    if (!response)
        throw new Error('消息尚未提交，请检查 QQ 连接');
    const error = getOneBotResponseError(response);
    if (error)
        throw new Error(error);
    return response.data?.message_id ?? response.message_id;
}
