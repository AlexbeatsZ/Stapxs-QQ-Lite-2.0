import { shallowReactive } from 'vue'

export function confirmedId(row: any) {
    if (row.simple_status) return row.simple_status === 'sent' ? row.confirmed_id : undefined
    return row.fake_msg ? undefined : row.message_id
}

export function canRecall(row: any, self: string | number) {
    const id = confirmedId(row)
    return String(row.sender?.user_id) === String(self) && !row.recalled && !row.revoke &&
        id != null && String(id) !== '' && String(id) !== '0' && !!row.message?.length
}

// Keep only a bounded window of observed rows in memory. Persist confirmed
// recalls separately so a server history refresh cannot erase their bodies.
export function createRecallHistory(storage?: Storage) {
    const recent = new Map<string, any>()
    const marked = shallowReactive(new Map<string, any>())
    const storageKey = 'qq-web:recalled:v1'
    try {
        for (const [id, row] of JSON.parse(storage?.getItem(storageKey) || '[]')) {
            if (typeof id === 'string' && row?.recalled && row.sender && Array.isArray(row.message))
                marked.set(id, row)
        }
    } catch { /* Storage may be unavailable on a private origin. */ }

    function retain(key: string, row: any) {
        marked.set(key, row)
        while (marked.size > 500) marked.delete(marked.keys().next().value!)
        if (!storage) return
        try {
            const saved: [string, any][] = []
            let remaining = 750000
            for (const pair of [...marked].reverse()) {
                if (!pair[1]) continue
                const size = JSON.stringify(pair).length
                if (size > remaining) continue
                remaining -= size
                saved.unshift(pair)
            }
            storage.setItem(storageKey, JSON.stringify(saved))
        } catch { /* Keep memory history on quota errors. */ }
    }

    function observe(scope: string, row: any) {
        const id = confirmedId(row)
        if (id == null || !row.sender || !row.message?.length || row.recalled ||
            !['message', 'message_sent'].includes(row.post_type)) return
        const key = scope + ':' + id
        if (marked.get(key)) return
        const item = { ...row, message_id: id, fake_message_id: undefined, simple_status: undefined,
            simple_recover: undefined, simple_key: undefined }
        if (marked.has(key)) retain(key, { ...item, recalled: true })
        else {
            recent.set(key, item)
            if (recent.size > 3000) recent.delete(recent.keys().next().value!)
        }
    }

    function mark(scope: string, id: string | number) {
        const key = scope + ':' + id
        if (marked.has(key)) return
        const row = recent.get(key)
        retain(key, row ? { ...row, recalled: true } : null)
        recent.delete(key)
    }

    function project(scope: string, rows: any[]) {
        const extra = new Map<string, any>()
        for (const [key, row] of marked) {
            if (row && key.startsWith(scope + ':')) extra.set(String(row.message_id), row)
        }
        const result = rows.map(row => {
            const id = String(confirmedId(row))
            const original = extra.get(id)
            if (!original) return row
            extra.delete(id)
            return original
        })
        // Some gateways omit recalled records entirely. Never mutate the
        // transport's list length, which also controls history pagination.
        return result.concat([...extra.values()])
    }
    return { observe, mark, project }
}

function browserStorage() {
    try { return globalThis.localStorage } catch { return undefined }
}
export const recalls = createRecallHistory(browserStorage())
