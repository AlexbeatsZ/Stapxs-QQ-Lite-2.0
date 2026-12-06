/* eslint-disable */
/* Reviewed reuse from AlexbeatsZ/Akasha-WeChat frontend/static, 2026-12-05 (shared workspace/composer/viewer).
Refresh with scripts/sync-wechat-ui.mjs after reviewing both design documents. */
import {icon} from './icons.js';
"use strict";

// Own fallback text, image lifetime and built-in identity in one place. The
// caller supplies the same media URL resolver used for messages and downloads.
function createAvatarRenderer(resolveMediaUrl) {
  function initials(name) {
    const value = String(name || "A").trim();
    if (!value) return "A";
    const parts = value.split(/\s+/).filter(Boolean);
    if (parts.length > 1 && /^[\x00-\x7f]+$/.test(value)) return (parts[0][0] + parts.at(-1)[0]).toUpperCase();
    return Array.from(value).slice(0, 2).join("");
  }

  function hue(seed) {
    let hash = 0;
    for (const char of String(seed || "Akasha")) hash = ((hash << 5) - hash + char.charCodeAt(0)) | 0;
    return 145 + Math.abs(hash % 76);
  }

  return function renderAvatar(element, person) {
    const transfer = person.username === "filehelper";
    element.textContent = initials(person.displayName);
    element.style.setProperty("--avatar-hue", hue(person.username));
    element.classList.toggle("is-group", person.sessionType === "group");
    element.classList.toggle("transfer-avatar", transfer);
    if (transfer) {
      element.replaceChildren(icon("transfer"));
      return;
    }

    const src = resolveMediaUrl(person.avatarUrl);
    if (!src) return;
    const image = document.createElement("img");
    image.className = "avatar-image";
    image.alt = "";
    image.loading = "lazy";
    image.addEventListener("error", () => image.remove(), {once: true});
    image.src = src;
    element.append(image);
  };
}

export {createAvatarRenderer};
