import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import ts from 'typescript'
const source=readFileSync(new URL('../src/renderer/src/simple/stickers.ts',import.meta.url),'utf8').replace(/^import[^\n]+\n/,'').replace('export async function','async function')
const code=ts.transpileModule(`const getOneBotResponseError=r=>r?.status==='failed'?'QQ rejected':null;${source};export {readSavedStickers}`,{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText
let readSavedStickers
test.before(async()=>{({readSavedStickers}=await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`))})
test('favorites use the configured endpoint, preserve native ordering and reject unsafe resources',async()=>{
    const calls=[]
    const items=await readSavedStickers(async(name,params)=>{calls.push([name,params]);return {data:['https://qq.example/one.gif','https://qq.example/two.gif','javascript:bad','https://qq.example/two.gif']}},{name:'fetch_custom_face',pagerType:'full',reverse:true})
    assert.deepEqual(calls,[['fetch_custom_face',{count:48}]])
    assert.deepEqual(items.map(x=>x.url),['https://qq.example/two.gif','https://qq.example/one.gif'])
})
test('full-list pagination expands until the authoritative response is complete',async()=>{
    const data=Array.from({length:60},(_,i)=>`https://qq.example/${i}.gif`),counts=[]
    const items=await readSavedStickers(async(_,params)=>{counts.push(params.count);return {data:data.slice(0,params.count)}},{name:'fetch_custom_face',pagerType:'full'})
    assert.deepEqual(counts,[48,96]);assert.equal(items.length,60)
})
test('unsupported, malformed and failed reads remain explicit errors',async()=>{
    await assert.rejects(()=>readSavedStickers(()=>assert.fail(),undefined),/未提供/)
    await assert.rejects(()=>readSavedStickers(async()=>({data:{}}),{name:'read'}),/未返回有效/)
    await assert.rejects(()=>readSavedStickers(async()=>({status:'failed'}),{name:'read'}),/rejected/)
})
