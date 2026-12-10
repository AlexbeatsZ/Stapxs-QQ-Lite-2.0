import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import ts from 'typescript'
import {computed, nextTick, reactive, ref, watch} from 'vue'
import {buildPlan} from '../src/renderer/src/simple/model.ts'

// Run the production adapter and its actual watchers with Vue's scheduler.
// The native textarea is deliberately outside Vue's virtual DOM, as in the app.
const source=readFileSync(new URL('../src/renderer/src/simple/Composer.vue',import.meta.url),'utf8').match(/<script[^>]*>([\s\S]*?)<\/script>/)[1]
const ast=ts.createSourceFile('Composer.ts',source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TS)
const names=new Set(['resizeInput','renderDraft','updateComposer','changed','remove','submit'])
const functions=ast.statements.filter(n=>ts.isFunctionDeclaration(n)&&names.has(n.name.text)).map(n=>n.getText(ast)).join('\n')
const watchers=ast.statements.filter(n=>ts.isExpressionStatement(n)&&ts.isCallExpression(n.expression)&&n.expression.expression.getText(ast)==='watch').map(n=>n.getText(ast)).join('\n')
async function setup(){
    const target=reactive({id:10,type:'group'}),key=computed(()=>`99:${target.type}:${target.id}`)
    const state=reactive({drafts:new Map(),outbox:[],resetDraft(key){this.drafts.set(key,{text:'',files:[]})}})
    const draft=computed(()=>{if(!state.drafts.has(key.value))state.resetDraft(key.value);return state.drafts.get(key.value)})
    const input=ref({value:'',style:{},scrollHeight:24}),busyKeys=ref(new Set())
    let finish,dispatches=0
    const runtime={input,draft,key,simple:state,busyKeys,busy:computed(()=>busyKeys.value.has(key.value)),muted:ref(false),unavailable:ref(''),error:ref(''),hasContent:computed(()=>!!draft.value.text.trim()||!!draft.value.files.length),
        chats:{chatInfo:{get show(){return target}}},auth:{loginInfo:{uin:99,nickname:'self'},jsonMap:{}},
        composerUI:{update(){ /* presentation only */ },attachments(){ /* presentation only */ },close(){ /* no popup in this fixture */ }},editor:{refresh(){ /* no mirror in Node */ },close(){ /* no popup in Node */ }},getMsgRawTxt:()=>'',
        contacts:{baseOnMsgList:new Map()},updateBaseOnMsgList(){ /* no contact resort */ },URL:{revokeObjectURL(){ /* no object URL in this fixture */ }},
        uuid:(()=>{let id=0;return()=>`local-${++id}`})(),buildPlan,
        executions:plan=>[{kind:'message',segments:plan.map(x=>({type:'text',text:x.text})),steps:[]}],
        prepare:async()=>'',execute:()=>{dispatches++;return new Promise(resolve=>{finish=resolve})},nextTick,watch}
    const module=ts.transpileModule(`export default runtime=>{const {${Object.keys(runtime).join(',')}}=runtime;${functions};${watchers};return {changed,submit,remove}}`,{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText
    const adapter=(await import(`data:text/javascript;base64,${Buffer.from(module).toString('base64')}`)).default(runtime)
    return {state,draft,input,target,key,adapter,finish:()=>finish('confirmed-id'),dispatches:()=>dispatches,async type(text){input.value.value=text;adapter.changed();await nextTick();await nextTick()}}
}
test('send consumes the captured draft and native input before Vue flush or acknowledgement',async()=>{
    const s=await setup();await s.type('中文 first draft 😀')
    const sending=s.adapter.submit()
    assert.equal(s.dispatches(),1)
    assert.equal(s.draft.value.text,'')
    assert.equal(s.input.value.value,'')
    await nextTick();await nextTick()
    assert.equal(s.draft.value.text,'')
    assert.equal(s.input.value.value,'')
    s.finish();await sending;await nextTick()
    assert.equal(s.input.value.value,'')
})
test('new typing survives the pending send and its late acknowledgement',async()=>{
    const s=await setup();await s.type('captured message')
    const sending=s.adapter.submit()
    await s.type('new draft while sending')
    s.finish();await sending;await nextTick();await nextTick()
    assert.equal(s.input.value.value,'new draft while sending')
    assert.equal(s.draft.value.text,'new draft while sending')
    assert.equal(s.dispatches(),1)
})
test('switching conversations projects the owning draft without importing the old DOM',async()=>{
    const s=await setup();await s.type('chat A')
    s.state.drafts.set('99:user:20',{text:'chat B',files:[]})
    Object.assign(s.target,{id:20,type:'user'})
    await nextTick();await nextTick()
    assert.equal(s.input.value.value,'chat B')
    await s.type('chat B edited')
    Object.assign(s.target,{id:10,type:'group'})
    await nextTick();await nextTick()
    assert.equal(s.input.value.value,'chat A')
    assert.equal(s.state.drafts.get('99:user:20').text,'chat B edited')
})
test('removing an attachment cannot read its deleted reference back from the native input',async()=>{
    const s=await setup(),attachment={id:'one',token:'[[file 01]]',file:new File(['x'],'a.txt')}
    s.draft.value.files.push(attachment)
    await s.type('before [[file 01]] after')
    s.adapter.remove(attachment)
    await nextTick();await nextTick()
    assert.equal(s.input.value.value,'before  after')
    assert.equal(s.draft.value.text,'before  after')
    assert.equal(s.draft.value.files.length,0)
})
