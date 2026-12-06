/* eslint-disable */
/* Reviewed reuse from AlexbeatsZ/Akasha-WeChat frontend/static, 2026-12-05 (shared workspace/composer/viewer).
Refresh with scripts/sync-wechat-ui.mjs after reviewing both design documents. */
import {setLoadingState,setErrorState} from './icons.js';
"use strict";

function createImageViewer(options = {}) {
  const {root=document, resolve=mediaProxyUrl, gallery=()=>state.messages, selected=()=>state.selected,
    formatTime=formatMessageTime, download=downloadVerified, requestOriginal=requestOriginalImage, notify=toast,
    copy=null} = options;
  const controller=new AbortController();
  const listen=(target,type,callback,options={})=>target.addEventListener(type,callback,{...options,signal:controller.signal});
  const dialog = root.querySelector("#" + "imageDialog");
  const preview = root.querySelector("#" + "imagePreview");
  const stage = root.querySelector("#" + "imageStage");
  const status = root.querySelector("#" + "imageStatus");
  const original = root.querySelector("#" + "imageOriginal");
  const originalStatus = root.querySelector("#" + "imageOriginalStatus");
  const controls = Object.fromEntries(["Previous", "Next", "RotateLeft", "RotateRight", "ZoomOut", "ZoomIn", "Reset", "Download", "Copy"].map(name => [name, root.querySelector("#" + `image${name}`)]));
  let images = [], index = 0, scale = 1, rotation = 0, x = 0, y = 0, drag = null;
  let baseWidth = 0, baseHeight = 0, loadToken = 0;

  function transform() {
    preview.style.transform = `translate(${x}px, ${y}px) rotate(${rotation}deg) scale(${scale})`;
    stage.classList.toggle("is-zoomed", scale > 1);
    controls.ZoomOut.disabled = scale <= .25; controls.ZoomIn.disabled = scale >= 8;
  }
  function fit() {
    const rotated = Math.abs(rotation % 180) === 90;
    const width = rotated ? preview.naturalHeight : preview.naturalWidth;
    const height = rotated ? preview.naturalWidth : preview.naturalHeight;
    const ratio = Math.min(1, (stage.clientWidth - 32) / Math.max(1, width), (stage.clientHeight - 32) / Math.max(1, height));
    baseWidth = preview.naturalWidth * ratio; baseHeight = preview.naturalHeight * ratio;
    preview.style.width = `${baseWidth}px`; preview.style.height = `${baseHeight}px`;
    transform();
  }
  function reset() { scale = 1; rotation = 0; x = 0; y = 0; fit(); }
  function zoom(factor) { scale = Math.min(8, Math.max(.25, scale * factor)); transform(); }
  function rotate(angle) { rotation = (rotation + angle) % 360; x = 0; y = 0; fit(); }
  function display() {
    const item = images[index]; if (!item) return;
    const token = ++loadToken;
    scale = 1; rotation = 0; x = 0; y = 0;
    setLoadingState(status, "正在加载…"); status.hidden = false; preview.hidden = true;
    root.querySelector("#" + "imageInfo").textContent = `${index + 1} / ${images.length} · ${item.senderDisplay || (Number(item.isSend) === 1 ? "我" : selected()?.displayName || "微信")} · ${formatTime(item.createTime)}${item.mediaQuality === "thumbnail" ? " · 缩略图（原图未下载）" : ""}`;
    root.querySelector("#" + "imageDimensions").textContent = "";
    original.hidden = item.mediaType !== "image" || item.mediaQuality !== "thumbnail";
    original.disabled = false; original.textContent = "获取原图";
    originalStatus.hidden = true; originalStatus.textContent = "";
    controls.Previous.disabled = index === 0; controls.Next.disabled = index === images.length - 1;
    for (const name of ["Download", "Copy", "RotateLeft", "RotateRight", "ZoomOut", "ZoomIn", "Reset"]) controls[name].disabled = true;
    preview.onload = () => {
      if (token !== loadToken) return;
      status.hidden = true; preview.hidden = false; reset();
      root.querySelector("#" + "imageDimensions").textContent = `${preview.naturalWidth} × ${preview.naturalHeight}`;
      for (const name of ["Download", "Copy", "RotateLeft", "RotateRight", "ZoomOut", "ZoomIn", "Reset"]) controls[name].disabled = false;
      controls.Copy.disabled = !copy && (!navigator.clipboard?.write || !window.ClipboardItem);
    };
    preview.onerror = () => { if (token === loadToken) { status.hidden = false; setErrorState(status, "图片加载失败", {retry: display}); } };
    preview.src = resolve(item.mediaUrl);
  }
  function change(step) { const next = index + step; if (next >= 0 && next < images.length) { index = next; display(); } }
  controls.Previous.onclick = () => change(-1); controls.Next.onclick = () => change(1);
  original.onclick = async () => {
    const item = images[index], token = loadToken, talker = selected()?.username;
    original.disabled = true;
    setLoadingState(original, "正在获取…");
    const current = () => token === loadToken && dialog.open && selected()?.username === talker;
    try {
      const acquired = await requestOriginal(item, text => {
        if (current()) { originalStatus.hidden = false; setLoadingState(originalStatus, text); }
      });
      if (current() && acquired) { images[index] = acquired; display(); }
    } catch (error) {
      if (current()) {
        original.textContent = "重试获取原图"; original.disabled = false;
        originalStatus.hidden = false; setErrorState(originalStatus, error.message, {retry: () => original.click()});
      }
      notify(error.message, true);
    }
  };
  controls.RotateLeft.onclick = () => rotate(-90); controls.RotateRight.onclick = () => rotate(90);
  controls.ZoomOut.onclick = () => zoom(1 / 1.25); controls.ZoomIn.onclick = () => zoom(1.25); controls.Reset.onclick = reset;
  controls.Download.onclick = () => {
    const item = images[index];
    download(controls.Download, resolve(item.mediaUrl), item.mediaQuality === "thumbnail" ? "图片预览" : "图片", 0, true);
  };
  controls.Copy.onclick = async () => {
    try {
      if (copy) {await copy(images[index].mediaUrl); return;}
      const canvas = document.createElement("canvas"); canvas.width = preview.naturalWidth; canvas.height = preview.naturalHeight;
      canvas.getContext("2d").drawImage(preview, 0, 0);
      const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/png"));
      if (!blob) throw new Error("copy");
      await navigator.clipboard.write([new ClipboardItem({"image/png": blob})]); notify("图片已复制");
    } catch (_) { notify("复制图片失败，请下载后复制", true); }
  };
  root.querySelector("#" + "closeImage").onclick = () => dialog.close();
  listen(stage, "wheel", event => { event.preventDefault(); if (!preview.hidden) zoom(event.deltaY < 0 ? 1.12 : 1 / 1.12); }, {passive: false});
  listen(preview, "dblclick", () => { if (scale === 1) zoom(2); else reset(); });
  listen(preview, "pointerdown", event => {
    if (event.button !== 0) return;
    drag = {id: event.pointerId, startX: event.clientX, startY: event.clientY, x, y};
    preview.setPointerCapture(event.pointerId); event.preventDefault();
  });
  listen(preview, "pointermove", event => { if (drag?.id === event.pointerId) { x = drag.x + event.clientX - drag.startX; y = drag.y + event.clientY - drag.startY; transform(); } });
  listen(preview, "pointerup", () => { drag = null; });
  listen(preview, "pointercancel", () => { drag = null; });
  listen(preview, "lostpointercapture", () => { drag = null; });
  listen(stage, "click", event => { if (event.target === stage) dialog.close(); });
  listen(dialog, "keydown", event => {
    if (event.key === "ArrowLeft") change(-1);
    else if (event.key === "ArrowRight") change(1);
    else if (["+", "="].includes(event.key) && !preview.hidden) zoom(1.25);
    else if (event.key === "-" && !preview.hidden) zoom(1 / 1.25);
    else if (event.key === "0" && !preview.hidden) reset();
    else return;
    event.preventDefault();
  });
  listen(window, "resize", () => { if (dialog.open && !preview.hidden) fit(); });
  listen(dialog, "close", () => {
    ++loadToken; drag = null; images = [];
    preview.onload = null; preview.onerror = null; preview.removeAttribute("src");
  });
  return {open(message, rows = gallery()) {
    images = rows.filter(item => item.mediaType === "image" && resolve(item.mediaUrl)).sort((a, b) => Number(a.createTime) - Number(b.createTime));
    if (message.mediaType !== "image") images = [message];
    index = images.findIndex(item => String(item.localId) === String(message.localId));
    if (index < 0) return;
    if (!dialog.open) dialog.showModal();
    display();
  }, close: () => { if (dialog.open) dialog.close(); }, destroy(){if(dialog.open)dialog.close();controller.abort();preview.removeAttribute("src");}};
}



export {createImageViewer};
