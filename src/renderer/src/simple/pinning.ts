import Option from '@renderer/function/option';
import { useSettingsStore } from '@renderer/state/settings';
import { useContactStore } from '@renderer/state/contact';
import { useAuthStore } from '@renderer/state/auth';
import { useSimpleStore } from './state';
import { sessionKey } from './model';
import { writeNativePin, readNativeSessions } from './native-sessions';
import { updateBaseOnMsgList } from '@renderer/function/utils/msgUtil';
export function pinnedSession(id: number, type: string) {
    const native = useSimpleStore().nativeSessions[sessionKey({ id, type })]?.pinned;
    if (typeof native === 'boolean')
        return native;
    const auth = useAuthStore(), settings = useSettingsStore();
    const list = settings.sysConfig.top_info?.[auth.loginInfo.uin];
    return Array.isArray(list) && list.some((value: any) => Number(value) === Number(id));
}
export async function toggleSessionPin(id: number, type: 'user' | 'group') {
    const auth = useAuthStore(), settings = useSettingsStore(), contacts = useContactStore(), simple = useSimpleStore();
    const desired = !pinnedSession(id, type), account = String(auth.loginInfo.uin);
    if (auth.jsonMap?.native_sessions?.pin?.name) {
        await writeNativePin(auth.jsonMap.native_sessions, { id, type }, desired);
        const rows = await readNativeSessions(auth.jsonMap.native_sessions);
        if (account !== String(auth.loginInfo.uin))
            return;
        if (rows)
            simple.nativeSessions = Object.fromEntries(rows.map(row => [sessionKey(row), row]));
        return;
    }
    const existing = settings.sysConfig.top_info || {};
    const pins = new Set<number>((Array.isArray(existing[account]) ? existing[account] : []).map(Number));
    if (desired)
        pins.add(id);
    else
        pins.delete(id);
    const updated = { ...existing, [account]: [...pins] };
    settings.sysConfig.top_info = updated;
    Option.save('top_info', updated);
    for (const contact of contacts.userList)
        if ((type === 'user' ? contact.user_id : contact.group_id) === id)
            contact.always_top = desired;
    const session = contacts.baseOnMsgList.get(id);
    if (session) {
        session.always_top = desired;
        contacts.baseOnMsgList.set(id, session);
    }
    updateBaseOnMsgList();
}
