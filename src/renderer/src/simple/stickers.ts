import {getOneBotResponseError} from '@renderer/function/utils/fileTransferUtil';

export async function readSavedStickers(call: (name:string, params:any)=>Promise<any>, mapping:any) {
    if (!mapping?.name) throw new Error('当前 QQ 连接未提供收藏表情读取');
    let count = 48, previous = -1;
    let urls: string[] = [];
    for (;;) {
        const response = await call(mapping.name, mapping.pagerType === 'full' ? {count} : {});
        const error = getOneBotResponseError(response);
        if (error) throw new Error(error);
        if (!Array.isArray(response?.data)) throw new Error('QQ 未返回有效的收藏表情列表');
        urls = response.data;
        if (mapping.pagerType !== 'full' || urls.length < count || urls.length === previous) break;
        previous = urls.length;
        count += 48;
    }
    if (mapping.reverse) urls = [...urls].reverse();
    return [...new Set(urls)].filter(value => {
        try { return typeof value === 'string' && new URL(value).protocol === 'https:'; }
        catch { return false; }
    }).map((url,index) => ({id:String(index),url,label:`收藏表情 ${index + 1}`}));
}
