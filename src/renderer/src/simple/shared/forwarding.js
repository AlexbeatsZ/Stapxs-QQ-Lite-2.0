/* eslint-disable */
/* Reviewed reuse from AlexbeatsZ/Akasha-WeChat frontend/static, 2026-12-05 (shared workspace/composer/viewer).
Refresh with scripts/sync-wechat-ui.mjs after reviewing both design documents. */
"use strict";

// Shared by both chat surfaces. Only the adapters know message and contact formats.
function createForwarding({chat, icon, renderAvatar, recipients, send, notify, beforeStart}) {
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
    <div class="forward-chosen" aria-label="已选收件人"></div>
    <div class="forward-list"></div>
    <footer><span role="status"></span><button type="button" disabled>发送</button></footer>`;
  const search = dialog.querySelector("input"), list = dialog.querySelector(".forward-list");
  const confirm = dialog.querySelector("footer button"), status = dialog.querySelector("footer span");
  const chosen = dialog.querySelector(".forward-chosen");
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
    chosen.replaceChildren();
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
    if (document.activeElement?.matches(":focus-visible"))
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
    if (dialog.open && event.key === "Escape" && !event.isComposing) {
      event.preventDefault();event.stopPropagation();dialog.close();return;
    }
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
    chosen.replaceChildren();
    search.value = status.textContent = "";
    search.disabled = true;
    list.replaceChildren(icon("loading"));
    dialog.showModal();
    let targets;
    const selected = new Map();
    try {
      targets = await recipients();
    } catch (error) {
      if (request === generation && dialog.open) list.textContent = error.message;
      return;
    }
    if (request !== generation || !dialog.open) return;
    search.disabled = false;
    search.focus();
    const buttons = new Map();
    function selectionChanged(item) {
      const on = selected.has(item.id);
      buttons.get(item.id).setAttribute("aria-checked", String(on));
      if (!on) {
        for (const chip of chosen.children) if (chip.dataset.id === item.id) chip.remove();
      } else {
        const chip = document.createElement("button");
        chip.type = "button";
        chip.dataset.id = item.id;
        chip.setAttribute("aria-label","移除 " + item.name);
        chip.title = item.name + " · " + item.detail;
        const name = document.createElement("span");
        name.textContent = item.name;
        chip.append(name,icon("close"));
        chip.onclick = () => {selected.delete(item.id);selectionChanged(item);};
        chosen.append(chip);
        chosen.scrollLeft = chosen.scrollWidth;
      }
      status.textContent = selected.size ? "已选 " + selected.size + " 个会话" : "";
      confirm.disabled = !selected.size;
    }
    function makeButton(item) {
      const button = document.createElement("button");
      button.type = "button";
      button.setAttribute("role","checkbox");
      button.setAttribute("aria-checked","false");
      const avatar = document.createElement("span");
      avatar.className = "avatar";
      avatar.setAttribute("aria-hidden","true");
      renderAvatar(avatar,{username:item.id,displayName:item.name,sessionType:item.sessionType,avatarUrl:item.avatarUrl});
      const label = document.createElement("span"), title = document.createElement("span"), detail = document.createElement("small");
      label.className = "forward-label";
      title.textContent = item.name;
      detail.textContent = item.detail;
      label.append(title,detail);
      const mark = document.createElement("span");
      mark.className = "forward-check";
      mark.append(icon("check"));
      button.append(mark,avatar,label);
      button.onclick = () => {
        if (selected.has(item.id)) selected.delete(item.id);
        else selected.set(item.id,item);
        selectionChanged(item);
      };
      return button;
    }
    function render() {
      const query = search.value.trim().toLowerCase();
      const matches = [];
      for (const item of targets) {
        if (!(item.name + " " + item.detail).toLowerCase().includes(query)) continue;
        if (!buttons.has(item.id)) buttons.set(item.id,makeButton(item));
        matches.push(buttons.get(item.id));
      }
      list.replaceChildren(...matches);
      list.scrollTop = 0;
      if (!matches.length) list.textContent = "没有匹配的联系人或群聊";
    }
    search.oninput = render;
    render();
    confirm.onclick = async () => {
      if (!selected.size || busy || request !== generation || !dialog.open) return;
      if (batch.length !== ids.size || batch.some(id => !ids.has(id))) {
        dialog.close();notify("消息已变更，请重新选择");return;
      }
      busy = true;
      dialog.close();
      refresh();
      try {
        await send(mode,batch,[...selected.values()]);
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
