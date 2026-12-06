/* eslint-disable */
/* Reviewed reuse from AlexbeatsZ/Akasha-WeChat frontend/static, 2026-12-05 (shared workspace/composer/viewer).
Refresh with scripts/sync-wechat-ui.mjs after reviewing both design documents. */
"use strict";

// Archive membership is explicit and account-scoped. Remember only presentation
// metadata so removed contacts and left rooms remain discoverable after reload.
function createConversationArchive(storage, prefix) {
  let account = '', manual = {}, records = {}, serialized = '';
  const snapshot = item => Object.fromEntries(['username','displayName','avatarUrl','conversationKind','sessionType','lastTimestamp','lastMessageId','preview','archiveReason'].map(key=>[key,item[key]]));
  function save() {
    if (!account) return;
    const value=JSON.stringify({manual,records});
    if (value===serialized) return;
    serialized=value;
    try {storage.setItem(`${prefix}:${account}`,value);} catch (_) {}
  }
  return {
    account(id) {
      if (account===id) return;
      account=id;manual={};records={};serialized='';
      if (id) try {
        const data=JSON.parse(storage.getItem(`${prefix}:${id}`)||'{}');
        if(data.manual&&typeof data.manual==='object'&&!Array.isArray(data.manual))manual=data.manual;
        if(data.records&&typeof data.records==='object'&&!Array.isArray(data.records))records=data.records;
      } catch (_) {}
    },
    merge(items, classify=item=>item) {
      const merged=new Map(Object.values(records).filter(item=>item?.username).map(item=>[item.username,item]));
      for(const item of items) if(item.username) merged.set(item.username,item);
      const rows=[...merged.values()].map(classify);
      records=Object.fromEntries(rows.map(item=>[item.username,snapshot(item)]));save();return rows;
    },
    set(item, archived) {manual[item.username]=Boolean(archived);records[item.username]=snapshot(item);save();},
    isArchived(item) {return manual[item.username]===true || Boolean(item.archiveReason);},
  };
}


export {createConversationArchive};
