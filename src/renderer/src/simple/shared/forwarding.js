/* eslint-disable */
/* Reviewed reuse from AlexbeatsZ/Akasha-WeChat frontend/static, 2026-12-05 (shared workspace/composer/viewer).
Refresh with scripts/sync-wechat-ui.mjs after reviewing both design documents. */
"use strict";

// Shared by both chat surfaces. Only the adapters know message and contact formats.
function createForwarding({chat, icon, recipients, send, notify, beforeStart}) {
  const form = chat.querySelector("#composer");
  const region = chat.querySelector(".message-region");
  const controller = new AbortController();
  const listen = (target, event, fn) => target.addEventListener(event, fn, {capture:true, signal:controller.signal});
  const dock = document.createElement("div");
  dock.className = "composer forward-dock";
  dock.inert = true;
  dock.innerHTML = `<div class="composer-row forward-tools" role="group" aria-label="消息选择">
    <button type="button" aria-label="取消选择" title="取消选择 (Esc)"></button>
    <output aria-live="polite"></output>
    <button type="button">逐条转发</button><button type="button">合并转发</button>
  </div>`;
  const [cancel, each, merge] = dock.querySelectorAll("button");
  cancel.append(icon("close"));
  const count = dock.querySelector("output");
  const dialog = document.createElement("dialog");
  dialog.className = "forward-picker";
  dialog.setAttribute("aria-label","选择转发对象");
  dialog.innerHTML = `<header><strong></strong><button type="button" aria-label="返回选择"></button></header>
    <input type="search" placeholder="搜索联系人或群聊" aria-label="搜索联系人或群聊">
    <div class="forward-list"></div>
    <footer><span role="status"></span><button type="button" disabled>发送</button></footer>`;
  const search = dialog.querySelector("input"), list = dialog.querySelector(".forward-list");
  const confirm = dialog.querySelector("footer button"), status = dialog.querySelector("footer span");
  const back = dialog.querySelector("header button");
  back.append(icon("close"));
  chat.append(dock, dialog);
  const ids = new Set();
  let active = false, busy = false, generation = 0;
  const rows = () => [...region.querySelectorAll("[data-forward-id]")];
  function refresh() {
    if (!active) return;
    for (const row of region.querySelectorAll('.message-row[aria-checked]:not([data-forward-id])')) clearRow(row);
    const visible = new Set();
    for (const row of rows()) {
      const id = row.dataset.forwardId;
      visible.add(id);
      row.setAttribute("aria-checked",String(ids.has(id)));
      row.setAttribute("aria-label",row.querySelector(".bubble")?.textContent.slice(0,100) || "消息");
      row.setAttribute("role","checkbox");
      row.tabIndex = 0;
      row.querySelector(".message-stack").inert = true;
    }
    for (const id of ids) if (!visible.has(id)) ids.delete(id);
    if (!busy) count.textContent = "已选 " + ids.size + " 条";
    else if (count.textContent !== "转发中") count.replaceChildren(icon("loading"),"转发中");
    each.disabled = merge.disabled = !ids.size || busy;
    cancel.disabled = busy;
  }
  function clearRow(row) {
    for (const name of ["role","aria-checked","aria-label","tabindex"]) row.removeAttribute(name);
    row.querySelector(".message-stack").inert = false;
  }
  function reset() {
    generation++;
    dialog.close();
    list.replaceChildren();
    ids.clear();
    active = busy = false;
    chat.classList.remove("is-selecting");
    form.inert = false;
    dock.inert = true;
    for (const row of region.querySelectorAll('[role="checkbox"][aria-checked].message-row')) {
      clearRow(row);
    }
  }
  function start(id) {
    if (active || !rows().some(row => row.dataset.forwardId === id)) return;
    beforeStart?.();
    active = true;
    ids.add(id);
    form.inert = true;
    dock.inert = false;
    chat.classList.add("is-selecting");
    refresh();
    rows().find(row => row.dataset.forwardId === id)?.focus({preventScroll:true});
  }
  function toggle(event) {
    if (!active) return;
    const row = event.target.closest(".message-row") ||
      event.target.closest(".md-run-content > .sender-name")?.nextElementSibling;
    if (!row) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const id = row.dataset.forwardId;
    if (!id || busy || dialog.open) return;
    if (ids.has(id)) ids.delete(id);
    else ids.add(id);
    refresh();
  }
  listen(region,"click",toggle);
  listen(region,"contextmenu",event => {
    if (active) {event.stopImmediatePropagation();event.preventDefault();}
  });
  listen(document,"keydown",event => {
    if (!active || dialog.open || busy) return;
    if (event.key === "Escape") {event.stopPropagation();reset();}
    else if (region.contains(event.target) && ["Enter"," "].includes(event.key)) toggle(event);
  });
  cancel.onclick = reset;
  back.onclick = () => dialog.close();
  dialog.onclick = event => {
    if (event.target === dialog) {
      const r = dialog.getBoundingClientRect();
      if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dialog.close();
    }
  };
  async function open(mode) {
    if (!active || busy || !ids.size || dialog.open) return;
    const batch = rows().map(row => row.dataset.forwardId).filter(id => ids.has(id));
    if (!batch.length || batch.length !== ids.size) return;
    const request = ++generation;
    dialog.querySelector("strong").textContent = (mode === "merged" ? "合并转发" : "逐条转发") + " · " + batch.length + " 条";
    confirm.disabled = true;
    search.value = status.textContent = "";
    search.disabled = true;
    list.replaceChildren(icon("loading"));
    dialog.showModal();
    let targets, target;
    try {
      targets = await recipients();
    } catch (error) {
      if (request === generation && dialog.open) list.textContent = error.message;
      return;
    }
    if (request !== generation || !dialog.open) return;
    search.disabled = false;
    search.focus();
    function render() {
      const query = search.value.trim().toLowerCase();
      const buttons = [];
      for (const item of targets) {
        if (!(item.name + " " + item.detail).toLowerCase().includes(query)) continue;
        const button = document.createElement("button");
        button.type = "button";
        const title = document.createElement("span"), detail = document.createElement("small");
        title.textContent = item.name;
        detail.textContent = item.detail;
        button.append(title,detail);
        button.setAttribute("aria-pressed",String(item === target));
        button.onclick = () => {
          list.querySelector('[aria-pressed="true"]')?.setAttribute("aria-pressed","false");
          target = item;
          button.setAttribute("aria-pressed","true");
          status.textContent = "发给 " + item.name;
          confirm.disabled = false;
        };
        buttons.push(button);
      }
      list.replaceChildren(...buttons);
      if (!buttons.length) list.textContent = "没有匹配的联系人或群聊";
    }
    search.oninput = () => {target = null;confirm.disabled = true;status.textContent = "";render();};
    render();
    confirm.onclick = async () => {
      if (!target || busy || request !== generation || !dialog.open) return;
      if (batch.length !== ids.size || batch.some(id => !ids.has(id))) {
        dialog.close();notify("消息已变更，请重新选择");return;
      }
      busy = true;
      dialog.close();
      refresh();
      try {
        await send(mode,batch,target);
        if (request === generation) reset();
      } catch (error) {
        if (request === generation) {
          busy = false;
          for (const id of batch.slice(0,error.completed || 0)) ids.delete(id);
          refresh();
        }
        notify(error.message || "转发结果未确认，请先检查目标会话");
      }
    };
  }
  each.onclick = () => open("individual");
  merge.onclick = () => open("merged");
  return {start, refresh, reset, destroy() {reset();controller.abort();dock.remove();dialog.remove();}};
}

export {createForwarding};
