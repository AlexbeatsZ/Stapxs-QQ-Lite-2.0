import {test} from 'node:test'
import assert from 'node:assert/strict'
import {forwardMessages} from '../src/renderer/src/simple/forward.ts'

test('individual forwarding waits for each receipt and stops at the first missing one',async()=>{
    const calls=[]
    await assert.rejects(forwardMessages('individual',['-8','2','5'],'user:7',async (name,args)=>{
        assert.equal(name,'forward_friend_single_msg')
        assert.equal(args.user_id,'7')
        calls.push(args.message_id)
        await Promise.resolve()
        return {data:calls.length === 1 ? {message_id:-52} : {}}
    }), {completed:1})
    assert.deepEqual(calls,['-8','2'])
})
test('merged forwarding submits one ordered node list, even for a single message',async()=>{
    for(const ids of [['3'],['9','-4']]){
        const calls=[]
        await forwardMessages('merged',ids,'group:42',async (...args)=>{
            calls.push(args)
            return {data:{message_id:7}}
        })
        assert.deepEqual(calls,[['send_group_forward_msg',{group_id:'42',messages:ids.map(id=>({type:'node',data:{id}}))}]])
    }
})

test('multiple recipients are distinct and a rejection stops the remaining batch',async()=>{
    const {forwardToRecipients}=await import('../src/renderer/src/simple/forward.ts')
    const calls=[]
    const people=['user:2','user:2','group:2','user:4'].map(id=>({id,name:id}))
    await assert.rejects(forwardToRecipients('merged',['1','3'],people,async name=>{
        calls.push(name)
        if (name.includes('group')) throw new Error('rejected')
        return {data:{message_id:1}}
    }),/1\/3.*group:2/)
    assert.deepEqual(calls,['send_private_forward_msg','send_group_forward_msg'])
})
