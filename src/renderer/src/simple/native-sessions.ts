import { Connector } from '@renderer/function/connect';
import { getOneBotResponseError } from '@renderer/function/utils/fileTransferUtil';
export type NativeSession = {
    id: number;
    type: 'user' | 'group';
    pinned?: boolean;
    boxed?: boolean;
};
export function parseNativeSessions(response: any): NativeSession[] {
    const list = Array.isArray(response) ? response : response?.sessions;
    if (!Array.isArray(list))
        throw new Error('会话状态响应格式不正确');
    return list.flatMap((item: any) => {
        const id = Number(item.id);
        if (!Number.isSafeInteger(id) || id <= 0 || !['user', 'group'].includes(item.type))
            return [];
        return [{ id, type: item.type, pinned: typeof item.pinned === 'boolean' ? item.pinned : undefined,
                boxed: item.type === 'group' && typeof item.boxed === 'boolean' ? item.boxed : undefined }];
    });
}
// This mapping is intentionally absent for SnowLuma 2.2.1. A placeholder
// get_recent_contact or an old browser-only top_info is not native state.
export async function readNativeSessions(mapping: any): Promise<NativeSession[] | null> {
    if (!mapping?.read?.name)
        return null;
    const response = await Connector.callRawApi(mapping.read.name, {}, 15000);
    const error = getOneBotResponseError(response);
    if (error)
        throw new Error(error);
    return parseNativeSessions(response.data);
}
export async function writeNativePin(mapping: any, session: NativeSession, pinned: boolean) {
    if (!mapping?.pin?.name)
        throw new Error('当前 QQ 连接尚不支持同步置顶');
    const response = await Connector.callRawApi(mapping.pin.name, { id: session.id, type: session.type, pinned }, 15000);
    const error = getOneBotResponseError(response);
    if (error)
        throw new Error(error);
}
