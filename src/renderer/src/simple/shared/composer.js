/* eslint-disable */
/* Reviewed reuse from AlexbeatsZ/Akasha-WeChat frontend/static, 2026-12-05 (shared workspace/composer/viewer).
Refresh with scripts/sync-wechat-ui.mjs after reviewing both design documents. */
"use strict";

// A File stays in tab memory. References are opaque, stable within that tab,
// and distinct even when two attachments share the same name.
function createAttachmentReferences() {
  const references = new WeakMap(), sequence = {picture: 0, file: 0};
  return file => {
    if (!references.has(file)) {
      const kind = file.type?.startsWith("image/") ? "picture" : "file";
      references.set(file, `[[${kind} ${String(++sequence[kind]).padStart(2, "0")}]]`);
    }
    return references.get(file);
  };
}

function attachmentOccurrences(text, files, reference) {
  const positions = [];
  for (const file of files) {
    const token = reference(file);
    let start = text.indexOf(token);
    while (start >= 0) {
      positions.push({file, token, start, end: start + token.length});
      start = text.indexOf(token, start + token.length);
    }
  }
  return positions.sort((a, b) => a.start - b.start);
}

function buildSendPlan(text, files, reference) {
  const plan = [], used = new Set();
  let cursor = 0;
  const appendText = value => { if (value.trim()) plan.push({kind: "text", text: value.trim()}); };
  for (const {file, token, start, end} of attachmentOccurrences(text, files, reference)) {
    appendText(text.slice(cursor, start));
    plan.push({kind: "file", file, token}); used.add(file);
    cursor = end;
  }
  appendText(text.slice(cursor));
  for (const file of files) if (!used.has(file)) plan.push({kind: "file", file, token: reference(file)});
  return plan;
}

// Replace the whole reference, including auto-paired closing brackets. A literal
// unknown reference remains ordinary text until the user chooses an attachment.
function attachmentCompletion(text, caret, files, reference) {
  const match = text.slice(0, caret).match(/\[\[([^\[\]\r\n]*)$/);
  if (!match) return null;
  const query = match[1].trim().toLowerCase();
  const suffix = text.slice(caret).match(/^[^\[\]\r\n]*\]\]/)?.[0] || (text[caret] === "]" ? "]" : "");
  return {from: caret - match[0].length, to: caret + suffix.length,
    options: files.map(file => ({file, token: reference(file)}))
      .filter(({file, token}) => !query || token.slice(2, -2).toLowerCase().includes(query) || file.name.toLowerCase().includes(query))};
}

// Small, syntax-independent counterpart of editor close-bracket behavior.
// All offsets use textarea's UTF-16 positions, preserving IME and emoji selections.
function bracketEdit(text, from, to, key) {
  const pairs = {"(": ")", "[": "]", "{": "}"};
  if (pairs[key]) return {from, to, insert: key + text.slice(from, to) + pairs[key], anchor: from + 1, head: to + 1};
  if (from !== to) return null;
  if (key === "Backspace" && from > 0 && pairs[text[from - 1]] === text[from])
    return {from: from - 1, to: from + 1, insert: "", anchor: from - 1, head: from - 1};
  if (Object.values(pairs).includes(key) && text[from] === key)
    return {from, to: from, insert: "", anchor: from + 1, head: from + 1};
  return null;
}


export {createAttachmentReferences, attachmentOccurrences, buildSendPlan, attachmentCompletion, bracketEdit};
