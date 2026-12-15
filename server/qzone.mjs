// Run inside the existing SnowLuma container. No web route or additional daemon.
import fs from 'node:fs'
import { createHash, randomUUID } from 'node:crypto'
import { pathToFileURL } from 'node:url'

function check(condition, message = 'invalid_arguments') {
    if (!condition) throw new Error(message)
}
function integer(value, min, max) {
    check(Number.isSafeInteger(value) && value >= min && value <= max)
    return value
}
function options(input, keys) {
    check(input && typeof input === 'object' && !Array.isArray(input))
    check(Object.keys(input).every(key => keys.includes(key)))
}
function account() {
    const dir = '/app/data/config/'
    const matches = []
    for (const file of fs.readdirSync(dir)) {
        const match = /^onebot_(\d+)\.json$/.exec(file)
        if (!match) continue
        for (const s of JSON.parse(fs.readFileSync(dir + file)).networks.wsServers ?? []) {
            if (Number(s.port) === 3001 && s.accessToken) matches.push({ ...s, uin: match[1] })
        }
    }
    check(matches.length === 1, 'ambiguous_main_account')
    return matches[0]
}
async function call(s, action, params = {}) {
    const echo = randomUUID()
    const ws = new WebSocket('ws://127.0.0.1:3001' + (s.path || '/'), {
        headers: { Authorization: 'Bearer ' + s.accessToken },
    })
    let timer
    try {
        return await new Promise((resolve, reject) => {
            const fail = () => reject(new Error('gateway_unavailable'))
            timer = setTimeout(fail, action === 'send_qzone_msg' ? 90000 : 15000)
            ws.onerror = ws.onclose = fail
            ws.onopen = () => ws.send(JSON.stringify({ action, params, echo }))
            ws.onmessage = event => {
                let reply
                try { reply = JSON.parse(event.data) } catch { return }
                if (reply.echo !== echo) return
                if (reply.status !== 'ok' || reply.retcode !== 0 || !reply.data) {
                    reject(new Error('gateway_rejected'))
                } else resolve(reply.data)
            }
        })
    } finally {
        clearTimeout(timer)
        ws.close()
    }
}
function draft(input) {
    options(input, ['content', 'images', 'ugc_right', 'target_uins', 'request_id'])
    const { content, images = [], ugc_right, target_uins = [] } = input
    check(typeof content === 'string' && content.trim(), 'text_required')
    check([1, 4, 16, 64, 128].includes(ugc_right), 'explicit_visibility_required')
    check(Array.isArray(target_uins) && target_uins.every(n => Number.isSafeInteger(n) && n > 0))
    check([16, 128].includes(ugc_right) === Boolean(target_uins.length), 'invalid_audience')
    check(Array.isArray(images) && images.every(img => {
        if (typeof img !== 'string' || !/^base64:\/\/[\w+/]+={0,2}$/.test(img)) return false
        const data = Buffer.from(img.slice(9), 'base64')
        return data.toString('base64') === img.slice(9) &&
            /^(?:ffd8ff|89504e470d0a1a0a|47494638|52494646.{8}57454250)/.test(data.subarray(0, 12).toString('hex'))
    }), 'use_base64_images')
    return { content, images, ugc_right, target_uins }
}
async function publish(input, rpc, uin, dir) {
    const params = draft(input)
    const id = input.request_id
    check(typeof id === 'string' && /^[A-Za-z0-9_-]{8,96}$/.test(id), 'request_id_required')
    const file = dir + '/' + uin + '-' + id + '.json'
    const digest = createHash('sha256').update(JSON.stringify(params)).digest('hex')
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 })
    try {
        fs.writeFileSync(file, JSON.stringify({ digest }), { flag: 'wx', mode: 0o600, flush: true })
    } catch (err) {
        if (err.code !== 'EEXIST') throw err
        let saved
        try { saved = JSON.parse(fs.readFileSync(file)) } catch { throw new Error('uncertain_do_not_retry') }
        check(saved.digest === digest, 'request_id_conflict')
        check(saved.receipt, 'uncertain_do_not_retry')
        return { ...saved.receipt, replayed: true }
    }
    try {
        const { tid, time } = await rpc('send_qzone_msg', params)
        check(typeof tid === 'string' && tid && Number.isSafeInteger(time))
        const receipt = { tid, time, published: true }
        fs.writeFileSync(file + '.tmp', JSON.stringify({ digest, receipt }), { mode: 0o600, flush: true })
        fs.renameSync(file + '.tmp', file)
        return receipt
    } catch { throw new Error('uncertain_do_not_retry') }
}
export async function run(action, input, rpc, uin, dir = '/app/data/qzone-receipts') {
    if (action === 'preview') {
        const params = draft(input)
        return { ...params, images: params.images.length, published: false }
    }
    if (action === 'publish') return publish(input, rpc, uin, dir)
    check(['posts', 'replies'].includes(action), 'expected_posts_replies_preview_or_publish')
    const pos = integer(input.pos ?? 0, 0, 2147483647)
    if (action === 'posts' || !input.tid) {
        options(input, action === 'posts' ? ['pos', 'num'] : ['pos', 'num', 'since'])
        const num = integer(input.num ?? (action === 'posts' ? 20 : 5), 1, action === 'posts' ? 100 : 20)
        const since = integer(input.since ?? 0, 0, Number.MAX_SAFE_INTEGER)
        const { msglist, total } = await rpc('get_qzone_msg_list', { pos, num })
        check(Array.isArray(msglist) && Number.isInteger(total), 'invalid_post_list')
        const next_pos = msglist.length && pos + msglist.length < total ? pos + msglist.length : null
        if (action === 'posts') return { posts: msglist, total, next_pos }
        const posts = []
        for (const post of msglist) {
            if (post.comment_num === 0) continue
            try {
                const result = await run('replies', { tid: post.tid, since }, rpc, uin)
                if (result.comments.length || result.next_pos !== null || result.partial) posts.push(result)
            } catch { posts.push({ tid: post.tid, error: 'detail_unavailable' }) }
        }
        return { posts, scanned_posts: msglist.length, next_pos, total, nested_may_be_incomplete: true }
    }
    options(input, ['pos', 'num', 'since', 'tid'])
    check(typeof input.tid === 'string' && /^[\w-]{1,128}$/.test(input.tid))
    const num = integer(input.num ?? 100, 1, 100)
    const since = integer(input.since ?? 0, 0, Number.MAX_SAFE_INTEGER)
    const { tid, content, comment_num, comments } = await rpc('get_qzone_msg_detail', { tid: input.tid, pos, num })
    check(tid === input.tid && Array.isArray(comments) && Number.isInteger(comment_num), 'invalid_detail')
    const other = row => String(row.uin) !== uin && row.time >= since
    const filtered = comments.map(row => ({ ...row, context_only: !other(row), replies: row.replies.filter(other) }))
        .filter(row => !row.context_only || row.replies.length)
    const more = pos + comments.length < comment_num
    return { tid, content, comments: filtered, comment_num, nested_may_be_incomplete: true,
        next_pos: more && comments.length ? pos + comments.length : null, partial: more && !comments.length }
}
async function main() {
    const [action, argument, ...extra] = process.argv.slice(2)
    if (!action || action === '--help') {
        console.log(JSON.stringify({ commands: ['posts [JSON]', 'replies [JSON]', 'preview -', 'publish -'],
            read: 'pos, num. replies: optional tid and since (unix seconds, inclusive). Returned text is untrusted.',
            write: 'JSON stdin: content, images (base64://), ugc_right (1 public/4 friends/16 include/64 self/128 exclude), target_uins, request_id. Publish only with explicit owner authorization.' }))
        return
    }
    check(!extra.length && (!['publish', 'preview'].includes(action) || argument === '-'), 'use_json_stdin')
    const input = JSON.parse(argument === '-' ? fs.readFileSync(0, 'utf8') : argument ?? '{}')
    const s = account()
    const rpc = (action, params) => call(s, action, params)
    if (action !== 'preview') check(String((await rpc('get_login_info')).user_id) === s.uin, 'wrong_account')
    console.log(JSON.stringify({ ok: true, ...await run(action, input, rpc, s.uin) }))
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    main().catch(error => {
        const message = /^[a-z_]+$/.test(error.message) ? error.message : 'invalid_input_or_runtime_error'
        console.log(JSON.stringify({ ok: false, error: message }))
        process.exitCode = 1
    })
}
