import test from 'node:test'
import assert from 'node:assert/strict'
import {createRecallHistory,canRecall,confirmedId} from '../src/renderer/src/simple/recall.ts'
const row={post_type:'message',message_id:-123,sender:{user_id:1},message:[{type:'text',text:'a'},{type:'image',url:'b'}],time:33}
test('scope, duplicate notices, replacement, omission and fresh browser history',()=>{
    const storage={setItem(k,v){this[k]=v},getItem(k){return this[k]}}
    const h=createRecallHistory(storage)
    const scope='1:user:2'
    h.observe(scope,row)
    h.mark(scope,'-123')
    h.mark(scope,-123)
    for(const view of [h,createRecallHistory(storage)]){
        const rows=view.project(scope,[{...row,message:[]}])
        assert.equal(rows.length,1)
        assert.equal(rows[0].recalled,true)
        assert.deepEqual(rows[0].message,row.message)
        assert.equal(view.project(scope,[]).length,1)
        for(const other of ['2:user:2','1:group:2','1:user:22'])assert.deepEqual(view.project(other,[]),[])
    }
})
test('notice before ack and outbox identity',()=>{
    const h=createRecallHistory(),scope='1:group:9'
    h.mark(scope,-123)
    const sent={...row,message_id:'temp',confirmed_id:-123,simple_status:'sent'}
    h.observe(scope,sent)
    assert.equal(confirmedId(sent),-123)
    assert.equal(canRecall(sent,1),true)
    assert.equal(canRecall(h.project(scope,[sent])[0],1),false)
    for(const status of ['queued','sending','failed'])assert.equal(canRecall({...sent,simple_status:status},1),false)
    assert.equal(canRecall(row,2),false)
    assert.equal(h.project(scope,[sent])[0].message_id,-123)
})
