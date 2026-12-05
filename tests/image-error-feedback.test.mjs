import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import ts from 'typescript'
const source=readFileSync(new URL('../src/renderer/src/components/MsgBody.vue',import.meta.url),'utf8').match(/<script[^>]*>([\s\S]*?)<\/script>/)[1]
const ast=ts.createSourceFile('MsgBody.ts',source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TS)
const body=ast.statements.find(n=>ts.isFunctionDeclaration(n)&&n.name.text==='imgLoadFail').getText(ast)
const code=ts.transpileModule(`export default runtime=>{const {document,setMessageError,setLoadingState,emit,$t}=runtime;${body};return imgLoadFail}`,{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText
const create=async runtime=>(await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`)).default(runtime)

test('a broken image preserves surrounding message content and retry is a fresh read',async()=>{
    const siblings=['before image','another attachment','after image'],events={},emitted=[]
    let source='https://example.com/broken.png',requests=0,insertions=0
    const image={style:{},offsetHeight:80,nextElementSibling:null,
        parentNode:{set innerText(_){assert.fail('must not erase the whole message')}},
        after(element){this.nextElementSibling=element;insertions++},
        addEventListener(name,handler){events[name]=handler},
        removeAttribute(name){assert.equal(name,'src');source=''},
        get src(){return source},set src(value){source=value;requests++}}
    const feedback={className:'',classList:{contains(name){return feedback.className.includes(name)},remove(name){feedback.className=feedback.className.replace(name,'')}},remove(){image.nextElementSibling=null}}
    const fail=await create({document:{createElement:()=>feedback},setMessageError(target,message,detail,options){target.retry=options.retry;target.message=message},setLoadingState(target,label){target.message=label},emit:(...args)=>emitted.push(args),$t:value=>value})
    fail({currentTarget:image})
    assert.equal(insertions,1);assert.equal(image.style.display,'none');assert.equal(feedback.message,'加载图片失败')
    feedback.retry();assert.equal(requests,1);assert.equal(source,'https://example.com/broken.png')
    assert.equal(feedback.message,'正在加载图片')
    fail({currentTarget:image});assert.equal(insertions,1)
    assert.deepEqual(siblings,['before image','another attachment','after image'])
    events.load();assert.equal(image.nextElementSibling,null);assert.equal(image.style.display,'')
    assert.deepEqual(emitted,[['imageLoaded',80]])
})
