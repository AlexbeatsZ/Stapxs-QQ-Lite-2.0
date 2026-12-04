import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import ts from 'typescript'
const source=readFileSync(new URL('../src/renderer/src/simple/native-sessions.ts',import.meta.url),'utf8')
const ast=ts.createSourceFile('native-sessions.ts',source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TS)
const bodies=ast.statements.filter(ts.isFunctionDeclaration).map(n=>n.getText(ast).replace(/^export /,'')).join('\n')
const code=ts.transpileModule(`export default (Connector,getOneBotResponseError)=>{${bodies};return {parseNativeSessions,readNativeSessions,writeNativePin}}`,{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText
const factory=async (connector,error)=> (await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`)).default(connector,error)
test('unsupported mapping never queries a placeholder endpoint or pretends native sync succeeded',async()=>{
    const api=await factory({callRawApi(){throw Error('should not call')}},()=>undefined)
    assert.equal(await api.readNativeSessions(undefined),null)
    await assert.rejects(api.writeNativePin(undefined,{id:1,type:'group'},true),/不支持/)
})
test('only explicit typed native flags are accepted',async()=>{
    const api=await factory({},()=>undefined)
    assert.deepEqual(api.parseNativeSessions({sessions:[{id:1,type:'group',pinned:true,boxed:false},{id:2,type:'user',pinned:'true',boxed:true},{id:3,type:'group',new_msg:false,always_top:true},{id:-1,type:'group'},{id:4,type:'guild'}]}),[{id:1,type:'group',pinned:true,boxed:false},{id:2,type:'user',pinned:undefined,boxed:undefined},{id:3,type:'group',pinned:undefined,boxed:undefined}])
})
test('pin mutation errors propagate without changing native state',async()=>{
    const calls=[];const api=await factory({callRawApi:async(...args)=>{calls.push(args);return {status:'failed',wording:'permission denied'}}},r=>r.status==='ok'?undefined:r.wording)
    await assert.rejects(api.writeNativePin({pin:{name:'verified_pin_action'}},{id:123,type:'group'},true),/permission denied/)
    assert.deepEqual(calls[0],[ 'verified_pin_action',{id:123,type:'group',pinned:true},15000])
})

const pinSource=ts.createSourceFile('pinning.ts',readFileSync(new URL('../src/renderer/src/simple/pinning.ts',import.meta.url),'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TS)
const pinBodies=pinSource.statements.filter(ts.isFunctionDeclaration).map(n=>n.getText(pinSource).replace(/^export /,'')).join('\n')
async function pinsRuntime(){
    const auth={loginInfo:{uin:99},jsonMap:{}},settings={sysConfig:{top_info:{99:[1,2],100:[7]}}},contacts={userList:[{user_id:1},{group_id:2}],baseOnMsgList:new Map([[2,{group_id:2}]])},simple={nativeSessions:{}}
    const saved=[];const runtime={useAuthStore:()=>auth,useSettingsStore:()=>settings,useContactStore:()=>contacts,useSimpleStore:()=>simple,Option:{save:(...args)=>saved.push(args)},sessionKey:s=>`${s.type}:${s.id}`,updateBaseOnMsgList(){/* isolated state update */},writeNativePin:async()=>{},readNativeSessions:async()=>[]}
    const body=ts.transpileModule(`export default r=>{${Object.keys(runtime).map(k=>`const ${k}=r.${k}`).join(';')};${pinBodies};return {pinnedSession,toggleSessionPin}}`,{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText
    const api=(await import(`data:text/javascript;base64,${Buffer.from(body).toString('base64')}`)).default(runtime)
    return {api,auth,settings,contacts,simple,saved}
}
test('interim pinning preserves existing account pins and updates only the selected item',async()=>{
    const {api,settings,contacts,saved}=await pinsRuntime()
    assert.equal(api.pinnedSession(1,'user'),true)
    await api.toggleSessionPin(2,'group')
    assert.deepEqual(settings.sysConfig.top_info,{99:[1],100:[7]})
    assert.equal(contacts.baseOnMsgList.get(2).always_top,false)
    await api.toggleSessionPin(3,'user')
    await api.toggleSessionPin(3,'user')
    assert.deepEqual(settings.sysConfig.top_info,{99:[1],100:[7]})
    assert.equal(saved.length,3)
})
test('an explicit authoritative unpin wins over an old local pin',async()=>{
    const {api,simple}=await pinsRuntime()
    simple.nativeSessions['user:1']={pinned:false}
    assert.equal(api.pinnedSession(1,'user'),false)
})
