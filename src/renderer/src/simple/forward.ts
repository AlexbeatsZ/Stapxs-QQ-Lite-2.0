type Request = (action:string, params:Record<string, unknown>)=>Promise<any>

// SnowLuma resolves original IDs, including their media and sender metadata.
export async function forwardMessages(mode:'individual'|'merged', ids:string[], target:string, request:Request) {
    const [kind, id] = target.split(':')
    if (!['user','group'].includes(kind) || !id || !ids.length || new Set(ids).size !== ids.length)
        throw new Error('请重新选择消息和收件人')
    const group = kind === 'group'
    const destination = group ? {group_id:id} : {user_id:id}
    const merged = mode === 'merged'
    const action = merged ? (group ? 'send_group_forward_msg' : 'send_private_forward_msg'): (group ? 'forward_group_single_msg' : 'forward_friend_single_msg')
    const requests = merged ? [{messages:ids.map(id => ({type:'node',data:{id}}))}]: ids.map(message_id => ({message_id}))
    let completed = 0
    for (const params of requests) {
        try {
            const response = await request(action, {...destination,...params})
            const receipt = response?.data?.message_id ?? response?.message_id
            if (receipt == null || !String(receipt) || String(receipt) === '0')
                throw new Error('没有收到消息编号')
            completed++
        } catch (error) {
            const progress = merged ? '合并转发未确认' : `逐条转发已确认 ${completed}/${ids.length} 条`
            const detail = error instanceof Error ? error.message : String(error)
            throw Object.assign(new Error(`${progress}，请检查目标会话。 ${detail}`), {completed})
        }
    }
}

export async function forwardToRecipients(mode:'individual'|'merged',ids:string[],targets:{id:string;name:string}[],request:Request) {
    const unique = [...new Map(targets.map(item=>[item.id,item])).values()]
    for (const [index, target] of unique.entries()) {
        try {
            await forwardMessages(mode,ids,target.id,request)
        } catch (error) {
            if (unique.length === 1) throw error
            const detail = error instanceof Error ? error.message : String(error)
            throw new Error(`已完成 ${index}/${unique.length} 个会话，在「${target.name}」停止。 ${detail}`)
        }
    }
}
