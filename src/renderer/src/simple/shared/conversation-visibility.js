/* eslint-disable */
/* Reviewed reuse from AlexbeatsZ/Akasha-WeChat frontend/static, 2026-12-05 (shared workspace/composer/viewer).
Refresh with scripts/sync-wechat-ui.mjs after reviewing both design documents. */
"use strict";

// A removal hides one observed activity version, never messages or membership.
// Metadata refreshes cannot revive it; a genuinely newer message or explicit
// opening from Contacts can. Storage is scoped to the signed-in account.
function createConversationVisibility(storage, prefix) {
  let account = '', hidden = {};
  const version = item => [Number(item.lastTimestamp || 0), String(item.lastMessageId || '')];
  const save = () => { if (account) try {storage.setItem(`${prefix}:${account}`,JSON.stringify(hidden));} catch (_) {} };
  return {
    account(id) {
      if (account === id) return;
      account = id; hidden = {};
      if (id) try { const data=JSON.parse(storage.getItem(`${prefix}:${id}`)||'{}'); if (data && typeof data==='object' && !Array.isArray(data)) hidden=data; } catch (_) {}
    },
    hide(item) {const activity=version(item); hidden[item.username]=activity[0]>0?activity:[Date.now()/1000, ""]; save();},
    show(id) {delete hidden[id]; save();},
    isHidden(item) {
      const old=hidden[item.username];
      if (!Array.isArray(old)) return false;
      const current=version(item);
      if (current[0] > old[0] || current[0] === old[0] && current[1] && old[1] && current[1] !== old[1]) {
        delete hidden[item.username]; save(); return false;
      }
      return true;
    },
  };
}


export {createConversationVisibility};
