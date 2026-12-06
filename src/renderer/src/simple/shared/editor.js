/* eslint-disable */
/* Reviewed reuse from AlexbeatsZ/Akasha-WeChat frontend/static, 2026-12-05 (shared workspace/composer/viewer).
Refresh with scripts/sync-wechat-ui.mjs after reviewing both design documents.
Vue adapter adds AbortController teardown and exposes the native insertion transaction. */
import {attachmentOccurrences, attachmentCompletion, bracketEdit} from './composer.js';
import {icon} from './icons.js';
"use strict";

// Keep the native textarea for selection, paste, accessibility and browser undo.
// A synchronized, inert backdrop supplies token color without an HTML editor.
function createComposerEditor({input, highlight, popup, files, reference, onChange, onSubmit, onError}) {
  const controller = new AbortController();
  const listen = (target, type, callback) => target.addEventListener(type, callback, {signal:controller.signal});
  let completion = null, active = 0, composing = false, applying = false, dismissed = "";
  const signature = () => `${input.selectionStart}:${input.value}`;
  function close() {
    completion = null; popup.hidden = true;
    input.removeAttribute("aria-activedescendant");
    input.setAttribute("aria-expanded", "false");
  }
  function syncScroll() {
    highlight.scrollTop = input.scrollTop; highlight.scrollLeft = input.scrollLeft;
  }
  function paint() {
    const content = document.createDocumentFragment();
    let cursor = 0;
    for (const {start, end} of attachmentOccurrences(input.value, files(), reference)) {
      content.append(document.createTextNode(input.value.slice(cursor, start)));
      const mark = document.createElement("mark"); mark.textContent = input.value.slice(start, end); content.append(mark);
      cursor = end;
    }
    content.append(document.createTextNode(input.value.slice(cursor) + "\n"));
    highlight.replaceChildren(content);
    // Reserve exactly the scrollbar width used by the textarea when it grows.
    const style = getComputedStyle(input);
    const scrollbar = input.offsetWidth - input.clientWidth;
    highlight.style.width = `${parseFloat(style.width) - scrollbar}px`;
    syncScroll();
  }
  function drawOptions() {
    popup.replaceChildren();
    if (!completion.options.length) {
      const empty = document.createElement("div"); empty.className = "reference-empty";
      empty.setAttribute("role", "status");
      empty.textContent = files().length ? "没有匹配的附件" : "先添加图片或文件，即可插入引用";
      popup.append(empty); input.removeAttribute("aria-activedescendant");
    }
    completion.options.forEach(({file, token}, index) => {
      const option = document.createElement("button"); option.type = "button";
      option.id = `attachment-option-${index}`; option.className = "reference-option";
      option.setAttribute("role", "option"); option.setAttribute("aria-selected", String(index === active));
      option.append(icon(file.type?.startsWith("image/") ? "image" : "file"));
      const label = document.createElement("span"), title = document.createElement("strong"), name = document.createElement("small");
      title.textContent = token; name.textContent = file.name; label.append(title, name); option.append(label);
      option.addEventListener("pointerdown", event => event.preventDefault());
      option.addEventListener("click", () => choose(index)); popup.append(option);
    });
    const hint = document.createElement("div"); hint.className = "reference-hint";
    hint.textContent = "↑↓ 选择 · Enter / Tab 插入 · Esc 关闭"; hint.setAttribute("aria-hidden", "true"); popup.append(hint);
    if (completion.options.length) {
      input.setAttribute("aria-activedescendant", `attachment-option-${active}`);
      popup.querySelector('[aria-selected="true"]')?.scrollIntoView({block: "nearest"});
    }
  }
  function refresh() {
    paint();
    const next = !composing && document.activeElement === input && input.selectionStart === input.selectionEnd
      ? attachmentCompletion(input.value, input.selectionStart, files(), reference) : null;
    if (!next || dismissed === signature()) { close(); return; }
    const previousToken = completion?.options[active]?.token;
    completion = next;
    active = Math.max(0, next.options.findIndex(item => item.token === previousToken));
    popup.hidden = false; input.setAttribute("aria-expanded", "true"); drawOptions();
  }
  function changed() { dismissed = ""; onChange(); }
  function apply(edit) {
    if (input.maxLength >= 0 && input.value.length - (edit.to - edit.from) + edit.insert.length > input.maxLength) {
      onError("消息已达字数上限，请先发送当前内容"); return;
    }
    applying = true;
    try {
      input.focus({preventScroll:true});
      if (edit.insert || edit.from !== edit.to) {
        input.setSelectionRange(edit.from, edit.to);
        // Chromium's editing command keeps a native undo transaction. The
        // fallback retains correct input on engines without that command.
        if (!document.execCommand("insertText", false, edit.insert)) input.setRangeText(edit.insert, edit.from, edit.to, "end");
      }
      input.setSelectionRange(edit.anchor, edit.head);
    } finally { applying = false; }
    changed();
  }
  function choose(index) {
    const item = completion?.options[index]; if (!item) return;
    const {from, to} = completion;
    apply({from, to, insert: item.token, anchor: from + item.token.length, head: from + item.token.length});
    close();
  }
  input.setAttribute("aria-autocomplete", "list"); input.setAttribute("aria-controls", popup.id);
  input.setAttribute("role", "combobox"); input.setAttribute("aria-expanded", "false"); input.setAttribute("aria-haspopup", "listbox");
  listen(input, "input", () => { if (!applying) changed(); });
  listen(input, "scroll", syncScroll);
  listen(input, "focus", () => { dismissed = ""; refresh(); });
  listen(input, "blur", close);
  listen(input, "compositionstart", () => { composing = true; close(); });
  listen(input, "compositionend", () => { composing = false; changed(); });
  listen(input, "beforeinput", event => {
    if (applying || composing || event.isComposing || !event.cancelable) return;
    const key = event.inputType === "insertText" ? event.data : event.inputType === "deleteContentBackward" ? "Backspace" : null;
    const edit = key && bracketEdit(input.value, input.selectionStart, input.selectionEnd, key);
    if (edit) { event.preventDefault(); apply(edit); }
  });
  listen(input, "keydown", event => {
    if (composing || event.isComposing || event.keyCode === 229) return;
    if (!popup.hidden && !event.ctrlKey && !event.metaKey && !event.altKey) {
      if (event.key === "Escape") { event.preventDefault(); dismissed = signature(); close(); return; }
      if (["ArrowDown", "ArrowUp"].includes(event.key) && completion.options.length) {
        event.preventDefault(); active = (active + (event.key === "ArrowDown" ? 1 : -1) + completion.options.length) % completion.options.length;
        drawOptions(); return;
      }
      if ((event.key === "Enter" || event.key === "Tab") && !event.shiftKey && completion.options.length) {
        event.preventDefault(); choose(active); return;
      }
      // An open but empty completion must never turn Enter into an accidental send.
      if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); return; }
    }
    if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); onSubmit(); }
  });
  listen(input, "select", () => { if (!applying) refresh(); });
  listen(input.ownerDocument, "selectionchange", () => { if (!applying && document.activeElement === input) refresh(); });
  const geometry = new ResizeObserver(() => paint());
  geometry.observe(input);
  const fontsChanged = () => onChange();
  document.fonts?.addEventListener("loadingdone", fontsChanged);
  document.fonts?.ready.then(fontsChanged);
  return {destroy() {controller.abort(); geometry.disconnect(); document.fonts?.removeEventListener("loadingdone", fontsChanged); close();}, refresh, close, insert(text) {const from=input.selectionStart,to=input.selectionEnd;apply({from,to,insert:text,anchor:from+text.length,head:from+text.length});}};
}

export {createComposerEditor};
