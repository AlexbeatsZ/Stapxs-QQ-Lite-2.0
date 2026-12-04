import assert from 'node:assert/strict'
import {test} from 'node:test'
import {buildPlan, completion, bracketEdit, nativeBox, isBoxed, messageRuns, visibleOutbox} from '../src/renderer/src/simple/model.ts'
const file=(id,type='image/png')=>({id,file:new File(['content'],`${id}.png`,{type}),token:`[[picture ${id}]]`})
test('QQ box membership never follows unread, mentions, mute, or pin state',()=>{
    assert.equal(nativeBox({new_msg:false,always_top:false,group_all_shut:-1}),undefined)
    for(const flag of [true,false])for(const unread of [true,false])for(const pin of [true,false])assert.equal(isBoxed({group_id:1,is_in_group_box:flag,new_msg:unread,always_top:pin,highlight:'@me'},{}),flag)
    assert.equal(isBoxed({group_id:1,is_in_group_box:true},{1:false}),false)
    assert.equal(isBoxed({group_id:1,user_id:2,is_in_group_box:true},{}),false)
})
test('repeated references repeat attachments in place and unused files append once',()=>{
    const a=file('01'),b=file('02');const plan=buildPlan(`前 ${a.token} 中 ${a.token} 后`,[a,b])
    assert.deepEqual(plan.map(x=>x.kind==='text'?x.text:x.attachment.id),['前 ','01',' 中 ','01',' 后','02'])
    assert.deepEqual(buildPlan('literal [[picture 99]]',[a]).map(x=>x.kind==='text'?x.text:x.attachment.id),['literal [[picture 99]]','01'])
})
test('completion starts on [[, filters filenames and consumes paired closers',()=>{
    const a=file('01');assert.deepEqual(completion('[[]]',2,[a]),{from:0,to:4,options:[a]})
    assert.deepEqual(completion('[[01]]',4,[a])?.options,[a])
    assert.deepEqual(completion('[[missing]]',9,[a])?.options,[])
    assert.equal(completion('plain',5,[a]),null)
})
test('native UTF-16 selection pairing, wrapping, skipping, and deleting',()=>{
    assert.deepEqual(bracketEdit('😀选择',2,4,'('),{from:2,to:4,insert:'(选择)',anchor:3,head:5})
    assert.deepEqual(bracketEdit('[]',1,1,'Backspace'),{from:0,to:2,insert:'',anchor:0,head:0})
    assert.deepEqual(bracketEdit('[]',1,1,']'),{from:1,to:1,insert:'',anchor:2,head:2})
})
const row=(id,sender,time=100)=>({message_id:id,sender:{user_id:sender},time,post_type:'message',message:[{type:'text',text:'hello'}]})
test('group sender runs end on sender, service, time gap and UTC+8 day changes',()=>{
    const rows=[row(1,1),row(2,1,101),row(3,2,102),{message_id:4,post_type:'notice',time:103},row(5,2,104),row(6,2,800),row(7,2,57599),row(8,2,57600)]
    assert.deepEqual(messageRuns(rows).map(r=>r.rows.map(x=>x.message_id)),[[1,2],[3],[4],[5],[6],[7],[8]])
})
test('outgoing rows only reconcile by exact confirmed server ID',()=>{
    const actual=[row('opaque-a',1)];const a={...row('local-a',1),simple_status:'sent',confirmed_id:'opaque-a'},b={...row('local-b',1),simple_status:'sent',confirmed_id:'opaque-b'},c={...row('local-c',1),simple_status:'failed'}
    assert.deepEqual(visibleOutbox(actual,[a,b,c]),[b,c])
})
