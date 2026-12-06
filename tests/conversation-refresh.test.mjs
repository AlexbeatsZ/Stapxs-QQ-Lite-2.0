import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {createHistoryRuntime,flushHistoryCallbacks,historyMessage} from './helpers/history-runtime.mjs';
const source=ts.createSourceFile('msg.ts',readFileSync(new URL('../src/renderer/src/function/msg.ts',import.meta.url),'utf8'),ts.ScriptTarget.Latest,true);
const code=source.statements.find(n=>ts.isFunctionDeclaration(n)&&n.name?.text==='saveUser').getText(source);
function setup(){
    const contacts={userList:[{user_id:1},{group_id:10},{group_id:20}],baseOnMsgList:new Map([[10,{group_id:10}],[20,{group_id:20}],[1,{user_id:1}]]),readyLists:new Set(),beginList(){/* fixture has no side effects */}};
    const runtime={useAuthStore:()=>({loginInfo:{uin:99},jsonMap:{/* fixture has no side effects */}}),useContactStore:()=>contacts,useSettingsStore:()=>({sysConfig:{session_display_mode:'all',top_info:null}}),getMsgData:(_name,msg)=>msg.list,msgPath:{friend_list:{/* fixture has no side effects */},group_list:{/* fixture has no side effects */}},saveClassInfo(){/* fixture has no side effects */},isPinyinReady:()=>false,hydrateContactPinyinLater(){/* fixture has no side effects */},sortContactListByPinyin(){/* fixture has no side effects */},mergeEarlySessionContacts:()=>false,updateBaseOnMsgList(){/* fixture has no side effects */},updateMenu(){/* fixture has no side effects */},app:{config:{globalProperties:{$t:x=>x}}},Connector:{send(){/* fixture has no side effects */}}};
    const module=ts.transpileModule(`let listLoadTimes=0;const {${Object.keys(runtime).join(',')}}=runtime;${code};return saveUser`,{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText;
    return {contacts,saveUser:new Function('runtime',module)(runtime)};
}
test('a successful group refresh replaces stale membership without duplicating contacts or losing friends',()=>{
    const {contacts,saveUser}=setup();saveUser({list:[{group_id:20},{group_id:30}]},'group');
    assert.deepEqual(contacts.userList.map(r=>r.user_id||r.group_id),[1,20,30]);
    assert.equal(contacts.baseOnMsgList.has(10),false);assert.equal(contacts.baseOnMsgList.has(1),true);
    assert.equal(contacts.readyLists.has('group'),true);
    saveUser({list:[{group_id:20},{group_id:30}]},'group');assert.equal(contacts.userList.length,3);
});
test('a failed group response cannot remove the previous good membership',()=>{
    const {contacts,saveUser}=setup();saveUser({/* fixture has no side effects */},'group');
    assert.equal(contacts.userList.length,3);assert.equal(contacts.baseOnMsgList.has(10),true);assert.equal(contacts.readyLists.size,0);
});
test('a transcript-owned history panel never receives the legacy delayed scroll correction',async()=>{
    const env=await createHistoryRuntime(),request=env.tracker.begin(env.chat.chatInfo.show);
    env.pan.dataset={scrollOwner:'transcript'};env.pan.scrollTop=345;
    await env.api.handleChatHistoryResponse({messages:[historyMessage('older')]},['getChatHistory',String(request.generation)],true);
    await flushHistoryCallbacks();assert.equal(env.pan.scrollTop,345);
});
