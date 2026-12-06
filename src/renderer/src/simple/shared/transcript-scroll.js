/* eslint-disable */
/* Reviewed reuse from AlexbeatsZ/Akasha-WeChat frontend/static, 2026-12-05 (shared workspace/composer/viewer).
Refresh with scripts/sync-wechat-ui.mjs after reviewing both design documents. */
"use strict";

// Keep a message at its viewport coordinate as media, paging and composer size
// settle. Height deltas alone cannot distinguish media above and below a reader.
function createTranscriptScroller({region, content, visibleTop = () => region.getBoundingClientRect().top, onLatest = () => {}}) {
  const controller = new AbortController();
  let position = null, expectedTop = null, destroyed = false;
  const rows = () => [...content.querySelectorAll('[data-message-id]')];
  function capture() {
    const top = visibleTop();
    const anchor = rows().find(row => row.getBoundingClientRect().bottom > top);
    return {atLatest: region.scrollHeight - region.scrollTop - region.clientHeight <= 24,
      scrollTop: region.scrollTop, id: anchor?.dataset.messageId, top: anchor?.getBoundingClientRect().top};
  }
  function remember() { position = capture(); onLatest(position.atLatest); return position; }
  function align() {
    if (destroyed || !position) return;
    let next = position.scrollTop;
    if (position.atLatest) next = region.scrollHeight;
    else {
      const anchor = rows().find(row => row.dataset.messageId === position.id);
      if (anchor && Number.isFinite(position.top)) next = region.scrollTop + anchor.getBoundingClientRect().top - position.top;
    }
    // Own only the event resulting from this exact correction. Real scrollbar,
    // wheel, touch and keyboard movement immediately establishes a new anchor.
    region.scrollTop = next;
    expectedTop = region.scrollTop;
    onLatest(position.atLatest);
  }
  function restore(saved) { position = {...saved}; align(); }
  function latest() { restore({atLatest:true}); }
  function locate(row, top = region.getBoundingClientRect().top + (region.clientHeight - row.getBoundingClientRect().height) / 2) {
    restore({atLatest:false, id:row.dataset.messageId, top, scrollTop:region.scrollTop});
  }
  region.addEventListener('scroll', () => {
    if (expectedTop !== null && Math.abs(region.scrollTop - expectedTop) < 1) { expectedTop = null; return; }
    expectedTop = null; remember();
  }, {passive:true, signal:controller.signal});
  for (const event of ['wheel','touchstart','pointerdown','keydown']) region.addEventListener(event, event => {
    expectedTop = null;
    remember();
    if (event.type === 'wheel' && event.deltaY < 0 || event.type === 'keydown' && ['ArrowUp','PageUp','Home'].includes(event.key)) position.atLatest = false;
  }, {passive:true, signal:controller.signal});
  const observer = new ResizeObserver(align);
  observer.observe(content); observer.observe(region);
  return {capture, remember, restore, latest, locate, align, destroy() {destroyed=true; controller.abort(); observer.disconnect(); position=null;}};
}


export {createTranscriptScroller};
