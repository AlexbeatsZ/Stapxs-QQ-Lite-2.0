import { UserFriendElem, UserGroupElem } from '@renderer/function/elements/information'
import { defineStore } from 'pinia'
import { shallowRef, reactive, ref } from 'vue'

export const useContactStore = defineStore('contact', () => {
    const userList = shallowRef<(UserFriendElem & UserGroupElem)[]>([])
    const showList = shallowRef<(UserFriendElem & UserGroupElem)[]>([])
    const groupAssistList = shallowRef<(UserFriendElem & UserGroupElem)[]>([])
    const baseOnMsgList = reactive(new Map<number, UserFriendElem & UserGroupElem>())
    const onMsgList = shallowRef<(UserFriendElem & UserGroupElem)[]>([])
    const newMsgCount = ref(0)
    const readyLists = reactive(new Set<string>())
    const pendingLists = reactive(new Set<string>())
    const listError = ref('')
    const listTimers = new Map<string, ReturnType<typeof setTimeout>>()
    function beginList(kind: string) {
        const previous = listTimers.get(kind)
        if (previous) clearTimeout(previous)
        pendingLists.add(kind)
        listError.value = ''
        listTimers.set(kind, setTimeout(() => {pendingLists.delete(kind); listTimers.delete(kind); listError.value = '联系人加载超时，请刷新重试'}, 15000))
    }
    function finishList(kind: string) {
        const timer = listTimers.get(kind)
        if (timer) clearTimeout(timer)
        listTimers.delete(kind)
        pendingLists.delete(kind)
    }
    const systemNoticesList = shallowRef<Record<string, any> | undefined>(undefined)

    return {
        readyLists,
        pendingLists,
        listError,
        beginList,
        finishList,
        userList,
        showList,
        groupAssistList,
        baseOnMsgList,
        onMsgList,
        newMsgCount,
        systemNoticesList,
    }
})
