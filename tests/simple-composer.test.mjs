import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import ts from 'typescript'
import {buildPlan} from '../src/renderer/src/simple/model.ts'
const source=readFileSync(new URL('../src/renderer/src/simple/Composer.vue',import.meta.url),'utf8').match(/<script[^>]*>([\s\S]*?)<\/script>/)[1]
const ast=ts.createSourceFile('Composer.ts',source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TS)
const submit=ast.statements.find(n=>ts.isFunctionDeclaration(n)&&n.name.text==='submit').getText(ast)
const transport=ts.createSourceFile('transport.ts',readFileSync(new URL('../src/renderer/src/simple/transport.ts',import.meta.url),'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TS)
const executionSource=transport.statements.find(n=>ts.isFunctionDeclaration(n)&&n.name.text==='executions').getText(transport).replace(/^export /,'')
const module=ts.transpileModule(`export default runtime=>{${Object.keys({hasContent:0,busy:0,muted:0,chats:0,key:0,auth:0,draft:0,simple:0,busyKeys:0,error:0,nextTick:0,changed:0,buildPlan:0,prepare:0,execute:0,contacts:0,updateBaseOnMsgList:0,getMsgRawTxt:0}).map(k=>`const ${k}=runtime.${k}`).join(';')};${executionSource};${submit};return submit}`,{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText
const load=async runtime=>(await import(`data:text/javascript;base64,${Buffer.from(module).toString('base64')}`)).default(runtime)
function setup(){
    const attachment={id:'file-01',file:new File(['data'],'a.txt',{type:'text/plain'}),token:'[[file 01]]'}
    const draft={value:{text:`before${attachment.token}after`,files:[attachment]}}
    const state={drafts:new Map([['99:group:10',draft.value]]),outbox:[],resetDraft(key){this.drafts.set(key,{text:'',files:[]})}}
    const runtime={hasContent:{value:true},busy:{value:false},muted:{value:false},chats:{chatInfo:{show:{id:10,type:'group'}}},key:{value:'99:group:10'},auth:{loginInfo:{uin:99,nickname:'self'},jsonMap:{}},draft,simple:state,busyKeys:{value:new Set()},error:{value:''},nextTick:fn=>fn(),changed(){ /* test has no DOM */ },buildPlan,prepare:async()=>'/prepared/file',execute:async()=> 'server-id',contacts:{baseOnMsgList:new Map()},updateBaseOnMsgList(){ /* separate sorting pipeline */ },getMsgRawTxt(){return 'preview'}}
    return {runtime,state,attachment}
}
test('single submit waits for each native file boundary in author order',async()=>{
    const {runtime,state}=setup(),sent=[];let inFlight=0
    runtime.execute=async(step,target)=>{assert.equal(inFlight++,0);sent.push([step.kind,target.id]);await new Promise(r=>setImmediate(r));inFlight--;return `server-${sent.length}`}
    await (await load(runtime))()
    assert.deepEqual(sent,[['message',10],['upload',10],['message',10]])
    assert.deepEqual(state.outbox.map(x=>x.simple_status),['sent','sent','sent'])
    assert.deepEqual(state.outbox.map(x=>x.confirmed_id),['server-1','server-2','server-3'])
    assert.equal(runtime.busyKeys.value.size,0)
})
test('failure retains only unsent suffix and never resends accepted prefix',async()=>{
    const {runtime,state}=setup();let count=0
    runtime.execute=async()=>{if(++count===2)throw new Error('file rejected');return 'accepted-prefix'}
    await (await load(runtime))()
    assert.equal(count,2)
    assert.equal(state.outbox.length,2)
    assert.equal(state.outbox[0].simple_status,'sent')
    const failed=state.outbox[1];assert.equal(failed.simple_status,'failed')
    assert.equal(failed.simple_recover.text,'[[file 01]]after')
    assert.equal(failed.simple_recover.files.length,1)
    assert.equal(failed.simple_after,1)
})
test('a conversation switch keeps original recipient and preserves the new draft',async()=>{
    const {runtime,state}=setup(),targets=[]
    runtime.prepare=async()=>{runtime.chats.chatInfo.show={id:20,type:'user'};runtime.key.value='99:user:20';state.drafts.set(runtime.key.value,{text:'new draft',files:[]});return '/prepared/file'}
    runtime.execute=async(step,target)=>{targets.push({...target});return `ack-${targets.length}`}
    await (await load(runtime))()
    assert.deepEqual(targets,[{id:10,type:'group'},{id:10,type:'group'},{id:10,type:'group'}])
    assert.equal(state.drafts.get('99:user:20').text,'new draft')
})
test('an account switch during preparation blocks the remaining sends',async()=>{
    const {runtime,state}=setup();let count=0
    runtime.prepare=async()=>{runtime.auth.loginInfo.uin=123;return '/prepared/file'}
    runtime.execute=async()=>{count++;return 'ack-prefix'}
    await (await load(runtime))()
    assert.equal(count,1)
    assert.match(state.outbox[1].simple_error,/账号已切换/)
    assert.equal(state.outbox[1].simple_recover.text,'[[file 01]]after')
})
test('ambiguous timeout has no automatic retry and exposes uncertainty',async()=>{
    const {runtime,state}=setup();let count=0
    runtime.execute=async()=>{count++;throw new Error('Request timeout')}
    await (await load(runtime))()
    assert.equal(count,1)
    assert.match(state.outbox[0].simple_error,/结果未确认/)
})
