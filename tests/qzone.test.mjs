import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import { run } from '../server/qzone.mjs'

const post = { content: '测试', ugc_right: 64, request_id: 'request-1' }
const scratch = t => {
    const path = fs.mkdtempSync(os.tmpdir() + '/qzone-')
    t.after(() => fs.rmSync(path, { recursive: true, force: true }))
    return path
}
test('preview stays offline and fails closed on malformed parameters', async () => {
    assert.equal((await run('preview', post)).published, false)
    for (const bad of [{ content: ' ' }, { ugc_right: undefined }, { ugc_right: 16 },
        { images: ['file:///etc/passwd'] }, { target_uins: [123] }, { unknown: 1 }]) {
        await assert.rejects(run('preview', { ...post, ...bad }))
    }
})
test('explicit visibility and pictures reach the gateway exactly once', async t => {
    let count = 0
    const dir = scratch(t)
    const send = input => run('publish', input, async (action, params) => {
        count++
        assert.equal(action, 'send_qzone_msg')
        assert.equal(params.ugc_right, 16)
        assert.deepEqual(params.target_uins, [99])
        assert.deepEqual(params.images, ['base64://iVBORw0KGgo='])
        return { tid: 'abc', time: 123 }
    }, '42', dir)
    const draft = { ...post, ugc_right: 16, target_uins: [99], images: ['base64://iVBORw0KGgo='] }
    assert.equal((await send(draft)).tid, 'abc')
    assert.equal((await send(draft)).replayed, true)
    await assert.rejects(send(post), /conflict/)
    assert.equal(count, 1)
})
test('uncertain and in-flight writes cannot be blindly repeated', async t => {
    let count = 0
    const dir = scratch(t)
    const send = () => run('publish', post, async () => { count++; throw Error() }, '42', dir)
    await Promise.all([assert.rejects(send(), /uncertain/), assert.rejects(send(), /uncertain/)])
    await assert.rejects(send(), /uncertain/)
    assert.equal(count, 1)
})
test('keep recent replies even under old self comments and paginate by raw rows', async () => {
    const rpc = async (action, params) => {
        if (action === 'get_qzone_msg_list') return { total: 10, msglist: [{ tid: 'abc', comment_num: 3 }] }
        assert.deepEqual(params, { tid: 'abc', pos: 0, num: 100 })
        return { tid: 'abc', comment_num: 3, comments: [
            { time: 1, uin: 42, replies: [{ time: 3, uin: 42 }, { time: 2, uin: 24 }] },
            { time: 1, uin: 24, replies: [] },
        ] }
    }
    const result = await run('replies', { since: 2 }, rpc, '42')
    assert.equal(result.next_pos, 1)
    assert.equal(result.posts[0].next_pos, 2)
    assert.equal(result.posts[0].comments.length, 1)
    assert.equal(result.posts[0].comments[0].context_only, true)
    assert.deepEqual(result.posts[0].comments[0].replies, [{ time: 2, uin: 24 }])
})
