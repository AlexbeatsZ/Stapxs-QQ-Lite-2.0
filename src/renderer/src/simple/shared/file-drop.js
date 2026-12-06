/* eslint-disable */
/* Reviewed reuse from AlexbeatsZ/Akasha-WeChat frontend/static, 2026-12-05 (shared workspace/composer/viewer).
Refresh with scripts/sync-wechat-ui.mjs after reviewing both design documents. */
"use strict";

// External-file detection and target tracking adapted from Stapxs QQ Lite PR #415.
// See THIRD_PARTY_NOTICES.txt. Uploads continue through Akasha's attachment queue.
const internalFileDragType = "application/x-akasha-internal-drag";

function hasExternalFiles(dataTransfer) {
  const types = Array.from(dataTransfer?.types || []);
  return types.includes("Files") && !types.includes(internalFileDragType);
}

function droppedFiles(dataTransfer) {
  const items = Array.from(dataTransfer?.items || []);
  if (!items.length) return {files: Array.from(dataTransfer?.files || []), folders: 0};
  const files = [];
  let folders = 0;
  for (const item of items) {
    if (item.kind !== "file") continue;
    if (item.webkitGetAsEntry?.()?.isDirectory) { folders++; continue; }
    const file = item.getAsFile();
    if (file) files.push(file);
  }
  return {files, folders};
}

function createFileDrop({target = window, canDrop, onDrop, onHint}) {
  const targets = new Set();
  let timer;
  let active = false;
  const listeners = [];
  function listen(type, handler) {
    target.addEventListener(type, handler, true);
    listeners.push([type, handler]);
  }
  function reset() {
    clearTimeout(timer);
    targets.clear();
    active = false;
    onHint(false);
  }
  function refresh() {
    if (active && !canDrop()) reset();
  }
  function hover(event) {
    if (!hasExternalFiles(event.dataTransfer)) return;
    // Even an unavailable chat must not navigate to a file dropped on the page.
    event.preventDefault();
    const allowed = canDrop();
    event.dataTransfer.dropEffect = allowed ? "copy" : "none";
    if (!allowed) { reset(); return; }
    active = true;
    onHint(true);
    clearTimeout(timer);
    timer = setTimeout(reset, 1000); // Native cancellation may omit dragleave/dragend.
  }
  listen("dragstart", event => {
    event.dataTransfer?.setData(internalFileDragType, "1");
    reset();
  });
  listen("dragenter", event => {
    if (hasExternalFiles(event.dataTransfer) && event.target) targets.add(event.target);
    hover(event);
  });
  listen("dragover", hover);
  listen("dragleave", event => {
    if (!hasExternalFiles(event.dataTransfer)) return;
    targets.delete(event.target);
    for (const item of targets) if (item.isConnected === false) targets.delete(item);
    if (!targets.size) reset();
  });
  listen("drop", event => {
    const external = hasExternalFiles(event.dataTransfer);
    reset();
    if (!external) return;
    event.preventDefault();
    if (canDrop()) onDrop(droppedFiles(event.dataTransfer));
  });
  for (const type of ["dragend", "blur", "pagehide"]) listen(type, reset);
  listen("keydown", event => { if (event.key === "Escape") reset(); });
  listen("resize", refresh);
  return {reset, refresh, destroy() {
    reset();
    for (const [type, handler] of listeners) target.removeEventListener(type, handler, true);
  }};
}



export {hasExternalFiles, droppedFiles, createFileDrop};
