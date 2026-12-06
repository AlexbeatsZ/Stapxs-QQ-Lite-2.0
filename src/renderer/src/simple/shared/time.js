/* eslint-disable */
/* Reviewed reuse from AlexbeatsZ/Akasha-WeChat frontend/static, 2026-12-05 (shared workspace/composer/viewer).
Refresh with scripts/sync-wechat-ui.mjs after reviewing both design documents. */
"use strict";

// Chat times always display in UTC+8 (Asia/Taipei), independent of the viewing
// device's time zone. Asia/Taipei has had no daylight saving since 1979, so
// calendar-day arithmetic can use the fixed offset.
const DISPLAY_TIME_ZONE = "Asia/Taipei";
const DISPLAY_UTC_OFFSET_MS = 8 * 3600000;
const DAY_MS = 86400000;
const displayFormats = {
  clock: new Intl.DateTimeFormat("zh-CN", {timeZone: DISPLAY_TIME_ZONE, hour: "2-digit", minute: "2-digit", hour12: false}),
  weekday: new Intl.DateTimeFormat("zh-CN", {timeZone: DISPLAY_TIME_ZONE, weekday: "short"}),
  monthDay: new Intl.DateTimeFormat("zh-CN", {timeZone: DISPLAY_TIME_ZONE, month: "numeric", day: "numeric"}),
  dayLabel: new Intl.DateTimeFormat("zh-CN", {timeZone: DISPLAY_TIME_ZONE, month: "long", day: "numeric", weekday: "short"}),
  dateTime: new Intl.DateTimeFormat("zh-CN", {timeZone: DISPLAY_TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false}),
};

function timestampMs(timestamp) {
  const value = Number(timestamp);
  return value < 1e12 ? value * 1000 : value;
}

function displayDay(ms) { return Math.floor((ms + DISPLAY_UTC_OFFSET_MS) / DAY_MS); }

// Unix seconds of 00:00 UTC+8 on the given calendar date, or NaN when the date does not exist.
function displayMidnightSeconds(year, month, day) {
  const utc = new Date(Date.UTC(year, month - 1, day));
  if (utc.getUTCFullYear() !== year || utc.getUTCMonth() !== month - 1 || utc.getUTCDate() !== day) return NaN;
  return Math.floor((utc.getTime() - DISPLAY_UTC_OFFSET_MS) / 1000);
}

function formatListTime(timestamp, now = Date.now()) {
  if (!timestamp) return "";
  const value = timestampMs(timestamp);
  if (displayDay(value) === displayDay(now)) return displayFormats.clock.format(value);
  if (now - value < 7 * DAY_MS) return displayFormats.weekday.format(value);
  return displayFormats.monthDay.format(value);
}

function formatMessageTime(timestamp) {
  if (!timestamp) return "";
  return displayFormats.clock.format(timestampMs(timestamp));
}

function formatMessageDateTime(timestamp) {
  if (!timestamp) return "";
  return displayFormats.dateTime.format(timestampMs(timestamp));
}

function dateLabel(timestamp, now = Date.now()) {
  const day = displayDay(timestampMs(timestamp)), today = displayDay(now);
  if (day === today) return "今天";
  if (day === today - 1) return "昨天";
  return displayFormats.dayLabel.format(timestampMs(timestamp));
}

function createMessageTime(timestamp) {
  const time = document.createElement("time");
  time.className = "message-time";
  time.textContent = formatMessageTime(timestamp);
  if (timestamp) time.dateTime = new Date(timestampMs(timestamp)).toISOString();
  time.title = formatMessageDateTime(timestamp) + "（UTC+8）";
  time.setAttribute("aria-label", "发送时间：" + time.title);
  return time;
}



export {formatMessageTime,formatMessageDateTime,dateLabel,createMessageTime};
