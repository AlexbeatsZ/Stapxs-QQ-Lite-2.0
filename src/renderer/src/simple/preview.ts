// Development-only fixture. No connection is created and no real message is sent.
import { useAuthStore } from '@renderer/state/auth';
import { useContactStore } from '@renderer/state/contact';
import { useChatStore } from '@renderer/state/chat';
import { useSettingsStore } from '@renderer/state/settings';
import { useUIStore } from '@renderer/state/ui';
import { login } from '@renderer/function/connect';
import { useSimpleStore } from './state';
export function seedPreview() {
    const auth = useAuthStore(), contacts = useContactStore(), chat = useChatStore(), settings = useSettingsStore(), simple = useSimpleStore();
    auth.loginInfo = { uin: 10000, nickname: '界面预览' };
    auth.jsonMap = { name: 'Preview', get_message: { name: 'get_msg' }, message_list: { name: 'get_group_msg_history', message_type: { user: 'private', group: 'group' }, source: '$.data.messages[*]', list: { message_id: '/message_id', sender: '/sender', message: '/message', time: '/time', post_type: '/post_type' } }, file_download: {} };
    settings.sysConfig.opt_ind_message = true;
    settings.sysConfig.view_opt_close_height_check = true;
    settings.sysConfig.close_ga = true;
    settings.sysConfig.top_info = { 10000: [20001] };
    settings.classes = [{ class_id: 1, class_name: '我的好友' }, { class_id: 2, class_name: '同学与朋友' }];
    const now = 1796400000;
    contacts.userList = [{ group_id: 20001, group_name: '界面设计讨论', member_count: 8, is_in_group_box: false, always_top: true, time: now * 1000, raw_msg: '一起把聊天做得简单一些。' }, { group_id: 20002, group_name: '周末出行', member_count: 12, is_in_group_box: false, time: (now - 1800) * 1000, raw_msg: '周六见', new_msg: true }, { group_id: 20003, group_name: '资料归档', member_count: 6, is_in_group_box: true, time: (now - 3600) * 1000, raw_msg: '文件已更新' }, { group_id: 20004, group_name: '开源项目讨论', member_count: 86, is_in_group_box: true }, { user_id: 10001, nickname: '林间', class_id: 1, time: (now - 4200) * 1000, raw_msg: '好，晚点聊。' }, { user_id: 10002, nickname: '小夏', class_id: 2, time: (now - 7200) * 1000, raw_msg: '这张图很不错' }] as any[];
    for (const item of contacts.userList)
        contacts.baseOnMsgList.set(item.user_id || item.group_id, item);
    chat.chatInfo.show = { id: 20001, type: 'group', name: '界面设计讨论', avatar: 'https://p.qlogo.cn/gh/20001/20001/0' };
    chat.chatInfo.info.group_members = Array.from({ length: 8 }, (_, i) => ({ user_id: 10000 + i })) as any[];
    const row = (id: number, sender: number, text: string, time: number) => ({ message_id: id, sender: { user_id: sender, nickname: sender === 10000 ? '我' : sender === 10001 ? '林间' : '小夏' }, post_type: 'message', message_type: 'group', group_id: 20001, time, message: [{ type: 'text', text }], raw_message: text });
    chat.messageList = [row(1, 10001, '把功能收一收，聊天本身就会舒服很多。', now - 1200), row(2, 10001, '最近聊天、好友、群聊，还有单独的群收纳盒。', now - 1180), row(3, 10000, '是的。收纳盒外的群，应该正常出现在聊天列表里。', now - 1000), row(4, 10002, '图文也可以一起发了？', now - 800), row(5, 10000, '可以。图片在上面预览，引用放在文字里，就能控制顺序。', now - 790), row(6, 10001, '这样就很顺手。', now - 600), ...Array.from({ length: 8 }, (_, i) => row(10 + i, 10001, `连续消息 ${i + 1} · 同一发送者共用一个头像，滚动时头像停靠在这一组的下沿。`, now - 590 + i)), row(30, 10000, '一起把聊天做得简单一些。', now), row(31, 10000, '自己发出的链接：https://example.com/qq-light-theme', now+1), row(32, 10001, '收到的链接：https://example.com/qq-dark-theme', now+2)];
    const image=row(33,10001,'图片与表情预览',now+3) as any;
    const src='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="320" height="200"><rect width="320" height="200" fill="#d3e3fd"/><circle cx="160" cy="100" r="55" fill="#0b57d0"/></svg>');
    image.message=[{type:'image',url:src,file:'preview.svg'},{type:'face',id:14}];chat.messageList.push(image);
    login.status = true;
    document.getElementById('load-view')?.remove();
    setTimeout(() => { simple.nativeSessions = { 'group:20001': { boxed: false }, 'group:20002': { boxed: false }, 'group:20003': { boxed: true }, 'group:20004': { boxed: true } }; simple.nativeStatus = 'ready'; }, 0);
    simple.mobileChat = false;
    if (new URLSearchParams(location.search).has('qq-archived')) {
        contacts.readyLists.add('group');contacts.readyLists.add('friend');
        contacts.baseOnMsgList.set(29999,{group_id:29999,group_name:'已退出的测试群',time:(now-9000)*1000,raw_msg_base:'退出前保留的历史预览'} as any);
        contacts.baseOnMsgList.set(10999,{user_id:10999,nickname:'已删除的测试好友',time:(now-10000)*1000,raw_msg_base:'删除前保留的历史预览'} as any);
    }
    if (new URLSearchParams(location.search).has('qq-error')) {
        useUIStore().loadHistoryFail = true;
        contacts.listError = '联系人读取失败，请刷新重试';
        const image = row(33,10001,'',now+3);
        image.message = [{type:'image',url:location.origin+'/missing-qq-image.png'}] as any;
        chat.messageList.push(image);
        const mixed = row(34,10001,'',now+4);
        mixed.message = [{type:'text',text:'这段文字和另一个附件在图片出错后仍然保留。'},
            {type:'image',url:location.origin+'/missing-qq-image-one.png'},
            {type:'text',text:'中间的文字：https://example.com/error-recovery'},
            {type:'image',url:location.origin+'/missing-qq-image-two.png'},
            {type:'text',text:'最后一段文字。'}] as any;
        chat.messageList.push(mixed);
        const outgoing = row(35,10000,'',now+5);
        outgoing.message = [{type:'image',url:location.origin+'/missing-qq-outgoing.png'}] as any;
        chat.messageList.push(outgoing);
        simple.outbox.push({...row(36,10000,'这是一条未发送成功的预览消息。',now+6),
            fake_message_id:'preview-failed',simple_key:'10000:group:20001',simple_status:'failed',
            simple_error:'连接已中断，请恢复内容后重试。',
            simple_recover:{text:'这是一条未发送成功的预览消息。',files:[]}});
    }
    if (new URLSearchParams(location.search).has('qq-loading')) {
        useUIStore().nowGetHistory = true;
        contacts.beginList('friend');
        contacts.beginList('group');
    }
}
