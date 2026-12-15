/* global globalThis */
import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import ts from 'typescript'
import {buildPlan} from '../src/renderer/src/simple/model.ts'
import {webcrypto} from 'node:crypto'
// Use the dependency's browser implementation with HTTP's crypto shape.
const cryptoDescriptor=Object.getOwnPropertyDescriptor(globalThis,'crypto')
Object.defineProperty(globalThis,'crypto',{configurable:true,value:{getRandomValues:webcrypto.getRandomValues.bind(webcrypto)}})
let uuid
test.before(async()=>{uuid=(await import('../node_modules/uuid/dist/esm-browser/v4.js')).default})
test.after(()=>Object.defineProperty(globalThis,'crypto',cryptoDescriptor))
const source=readFileSync(new URL('../src/renderer/src/simple/Composer.vue',import.meta.url),'utf8').match(/<script[^>]*>([\s\S]*?)<\/script>/)[1]
const ast=ts.createSourceFile('Composer.ts',source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TS)
const submit=ast.statements.find(n=>ts.isFunctionDeclaration(n)&&n.name.text==='submit').getText(ast)
const transport=ts.createSourceFile('transport.ts',readFileSync(new URL('../src/renderer/src/simple/transport.ts',import.meta.url),'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TS)
const executionSource=transport.statements.find(n=>ts.isFunctionDeclaration(n)&&n.name.text==='executions').getText(transport).replace(/^export /,'')
const module=ts.transpileModule(`export default runtime=>{${Object.keys({recalls:0,uuid:0,hasContent:0,busy:0,muted:0,unavailable:0,chats:0,key:0,auth:0,draft:0,simple:0,busyKeys:0,error:0,updateComposer:0,buildPlan:0,prepare:0,execute:0,contacts:0,updateBaseOnMsgList:0,getMsgRawTxt:0}).map(k=>`const ${k}=runtime.${k}`).join(';')};${executionSource};${submit};return submit}`,{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText
const load=async runtime=>(await import(`data:text/javascript;base64,${Buffer.from(module).toString('base64')}`)).default(runtime)
function setup(){
    const attachment={id:'file-01',file:new File(['data'],'a.txt',{type:'text/plain'}),token:'[[file 01]]'}
    const draft={value:{text:`before${attachment.token}after`,files:[attachment]}}
    const state={drafts:new Map([['99:group:10',draft.value]]),outbox:[],resetDraft(key){this.drafts.set(key,{text:'',files:[]})}}
    const runtime={recalls:{observe:()=>{}},uuid,unavailable:{value:false},hasContent:{value:true},busy:{value:false},muted:{value:false},chats:{chatInfo:{show:{id:10,type:'group'}}},key:{value:'99:group:10'},auth:{loginInfo:{uin:99,nickname:'self'},jsonMap:{}},draft,simple:state,busyKeys:{value:new Set()},error:{value:''},updateComposer(){ /* DOM synchronization is covered with Vue's scheduler in composer-draft.test.mjs */ },buildPlan,prepare:async()=>'/prepared/file',execute:async()=> 'server-id',contacts:{baseOnMsgList:new Map()},updateBaseOnMsgList(){ /* separate sorting pipeline */ },getMsgRawTxt(){return 'preview'}}
    return {runtime,state,attachment}
}
test('single submit waits for each native file boundary in author order',async()=>{
    assert.equal(crypto.randomUUID,undefined)
    const {runtime,state}=setup(),sent=[];let inFlight=0
    runtime.execute=async(step,target)=>{assert.equal(inFlight++,0);sent.push([step.kind,target.id]);await new Promise(r=>setImmediate(r));inFlight--;return `server-${sent.length}`}
    await (await load(runtime))()
    assert.deepEqual(sent,[['message',10],['upload',10],['message',10]])
    assert.deepEqual(state.outbox.map(x=>x.simple_status),['sent','sent','sent'])
    assert.deepEqual(state.outbox.map(x=>x.confirmed_id),['server-1','server-2','server-3'])
    assert.equal(runtime.busyKeys.value.size,0)
})

const attachmentFunctions=['add','paste'].map(name=>ast.statements.find(n=>ts.isFunctionDeclaration(n)&&n.name.text===name).getText(ast)).join('\n')
const attachmentModule=ts.transpileModule(`export default runtime=>{const {uuid,draft,error,insert,nextTick,input,attachmentReference,URL,dragging,unavailable}=runtime;${attachmentFunctions};return {add,paste}}`,{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText
async function attachmentSetup(){
    const draft={value:{text:'',files:[]}},error={value:''},dragging={value:true}
    const runtime={uuid,unavailable:{value:false},draft,error,dragging,insert:token=>draft.value.text+=token,nextTick:fn=>fn(),input:{value:{focus(){ /* no browser input in this test */ }}},attachmentReference:(()=>{let i=0;return file=>`[[${file.type.startsWith('image/')?'picture':'file'} ${++i}]]`})(),URL:{createObjectURL:file=>`blob:${file.name}`}}
    const handlers=(await import(`data:text/javascript;base64,${Buffer.from(attachmentModule).toString('base64')}`)).default(runtime)
    return {draft,error,dragging,...handlers}
}
test('HTTP file picker stages attachments and can select the same file again',async()=>{
    const {add,draft}=await attachmentSetup(),file=new File(['image'],'image.png',{type:'image/png'}),target={files:[file],value:'image.png'}
    add([...target.files]);target.value='';add([...target.files]);target.value=''
    assert.equal(target.value,'');assert.equal(draft.value.files.length,2)
    assert.notEqual(draft.value.files[0].id,draft.value.files[1].id)
    assert.equal(draft.value.files[0].url,'blob:image.png')
    assert.equal(draft.value.text,'[[picture 1]][[picture 2]]')
})
test('HTTP paste stages images with accompanying text and leaves ordinary text paste native',async()=>{
    const {paste,draft}=await attachmentSetup();let prevented=0
    paste({clipboardData:{files:[],getData:()=>''},preventDefault(){prevented++}})
    assert.equal(prevented,0)
    paste({clipboardData:{files:[new File(['image'],'clipboard.png',{type:'image/png'})],getData:()=> 'caption '},preventDefault(){prevented++}})
    assert.equal(prevented,1);assert.equal(draft.value.files.length,1);assert.equal(draft.value.text,'caption [[picture 1]]')
})
test('HTTP file staging preserves image/file order for the shared drop controller',async()=>{
    const {add,draft}=await attachmentSetup()
    add([new File(['image'],'drop.png',{type:'image/png'}),new File(['text'],'note.txt',{type:'text/plain'})])
    assert.equal(draft.value.files.length,2)
    assert.equal(draft.value.text,'[[picture 1]][[file 2]]')
})
test('HTTP stream preparation creates a UUID and keeps the large-file streaming path',async()=>{
    const prepareSource=transport.statements.find(n=>ts.isFunctionDeclaration(n)&&n.name.text==='prepare').getText(transport).replace(/^export /,'')
    const prepareModule=ts.transpileModule(`export default runtime=>{const {uuid,uploadFileStream,Connector,arrayBufferToBase64}=runtime;${prepareSource};return prepare}`,{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText
    let called=0
    const prepare=(await import(`data:text/javascript;base64,${Buffer.from(prepareModule).toString('base64')}`)).default({uuid,Connector:{callRawApi(){ /* transport is captured by the stream stub */ }},arrayBufferToBase64(){assert.fail('large upload must not fall back')},uploadFileStream:async(file,options)=>{called++;assert.match(options.streamId,/^[\da-f-]{36}$/);assert.equal(file.size,9*1024*1024);return '/streamed/file'}})
    assert.equal(await prepare({file:new File([new Uint8Array(9*1024*1024)],'large.bin')},{file_upload_stream:{name:'upload_file_stream'}},()=>{}),'/streamed/file')
    assert.equal(called,1)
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
test('a left or deleted conversation never submits text or attachments',async()=>{const {runtime,state}=setup();runtime.unavailable.value='已退出群聊';runtime.execute=async()=>assert.fail('archived inactive chat must not send');await (await load(runtime))();assert.equal(state.outbox.length,0);});
test('ambiguous timeout has no automatic retry and exposes uncertainty',async()=>{
    const {runtime,state}=setup();let count=0
    runtime.execute=async()=>{count++;throw new Error('Request timeout')}
    await (await load(runtime))()
    assert.equal(count,1)
    assert.match(state.outbox[0].simple_error,/结果未确认/)
})
test('saved QQ stickers keep their native URL without a binary upload',async()=>{
    const prepareSource=transport.statements.find(n=>ts.isFunctionDeclaration(n)&&n.name.text==='prepare').getText(transport).replace(/^export /,'')
    const prepareModule=ts.transpileModule(`export default runtime=>{const {uuid,uploadFileStream,Connector,arrayBufferToBase64}=runtime;${prepareSource};return prepare}`,{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText
    const prepare=(await import(`data:text/javascript;base64,${Buffer.from(prepareModule).toString('base64')}`)).default({uuid,uploadFileStream:()=>assert.fail('saved sticker must not upload again'),Connector:{},arrayBufferToBase64:()=>assert.fail('saved sticker is a native resource')})
    assert.equal(await prepare({sourceUrl:'https://qq.example/saved.gif'},{},()=>{}),'https://qq.example/saved.gif')
})
