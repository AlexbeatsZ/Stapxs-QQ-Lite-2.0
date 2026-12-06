/* eslint-disable */
/* Reviewed reuse from AlexbeatsZ/Akasha-WeChat frontend/static, 2026-12-05 (shared workspace/composer/viewer).
Refresh with scripts/sync-wechat-ui.mjs after reviewing both design documents. */
"use strict";

// A sender run cannot cross another sender, a service event, a calendar day,
// or a long pause. Use stable sender identities, never a shared display name.
function sameSenderRun(previous, message) {
  if (!previous || !message) return false;
  const system = row => row.mediaType === "system" || [10000, 10002].includes(Number(row.localType));
  if (system(previous) || system(message)) return false;
  if (Number(previous.isSend) !== Number(message.isSend)) return false;
  const sender = row => Number(row.isSend) === 1 ? "self" : row.senderUsername;
  if (!sender(previous) || sender(previous) !== sender(message)) return false;
  const seconds = row => Number(row.createTime) > 1e12 ? Number(row.createTime) / 1000 : Number(row.createTime);
  const a = seconds(previous), b = seconds(message);
  return Math.floor((a + 28800) / 86400) === Math.floor((b + 28800) / 86400) && b >= a && b - a <= 600;
}


export {sameSenderRun};
