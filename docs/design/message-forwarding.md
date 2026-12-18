# Message forwarding and delivery correlation

## Scope

Individual forwarding must preserve selected message bodies and chronological
order, including mixed text/images. Single and merged forwarding share outgoing
image conversion. Sent-message callbacks also serve ordinary chat sends.

## Selection and sending

- Snapshot source messages before opening the destination; search uses its visible
  result list. Normalize selected IDs as strings. Selection click order must not
  change chronological order.
- Sort by timestamp and available sequence, preserving source order for ties.
  Message IDs are opaque and cannot be used as a chronological tie-breaker.
- Deep-copy the selection so confirmation, source normalization and chat switches
  cannot change its bodies or captured destination.
- Wait for each OneBot response and check success before sending the next item.
  Rejection or timeout stops the batch and reports the completed count. Do not
  automatically retry an ambiguous send.
- Dismiss confirmation and guard repeat clicks before sending. Recheck the visible
  destination before adding each local placeholder.
- `Connector.sendAndWait` retains the UI callback and awaits the same echo. Only
  actively awaited legacy echoes enter its response map; cleanup runs on success,
  timeout and dispatch failure. Native/WebSocket and HTTP/SSE retain their paths.

## Images and source ownership

Received image `url` is not an outgoing parameter. Copy a transferable URL into
`file` when the received file is a cache name. Retain explicit HTTP, file URI,
absolute path and `base64://` sources, convert image data URLs to `base64://`, and
preserve flash types. Do not rasterize remote images, which also preserves GIFs.
A cache name without a loadable URL or file source is resolved through OneBot
`get_image` before encoding. Use its loadable `url`, then its local `file` path;
a failed lookup or response without either source stops forwarding with an error.
This includes SnowLuma self-sent image echoes with `<md5>.png` and an empty URL.
Resolve images in copied payloads, including nested merged-forward node content,
so the original timeline is unchanged. Images that already have a loadable source
do not require another request.

Single, individual, merged forwarding and "+1" share this asynchronous
preparation. Individual forwarding resolves every selected image before sending
the first message, then retains the existing ordered, acknowledged sends and
partial-progress errors. Capture the destination before resolving images so an
intervening chat switch cannot redirect the send. A browser-only blob without a
transferable source fails before batch sending.

The encoder copies segments before removing `type` and remapping `_type`; encoding
cannot mutate the timeline or snapshot.

Reference: [OneBot 11 image segments](https://github.com/botuniverse/onebot-11/blob/master/message/segment.md#图片).

## Delivery correlation

- An acknowledgement binds the exact local UUID to the real ID. A failed
  acknowledgement removes only that placeholder.
- Live self events update a matching message ID, sender and group, preserving its
  stable UI key. Never consume the latest placeholder or delete unrelated history.
- A self event before acknowledgement may temporarily add the real record. The
  acknowledgement merges it into its own placeholder and removes only duplicates.
- `getSendMsg` echoes carry real ID and local UUID. Update that exact placeholder,
  including index zero and backward response arrival. Recheck it remains in the
  active timeline after async normalization.
- Same-second messages without sequence retain backend/insertion order.

## Verification

Run `yarn test:forwarding`, `yarn check`, `yarn test:file-transfer` and `yarn build`.
The forwarding suite executes production dialog callbacks, encoder, send
callbacks, self-event handler and connector methods with controlled stores and
transport. It covers delayed responses, chat switches, search, backward arrival,
failures, image sources and source ownership. These checks do not establish real
QQ delivery, which requires a logged-in backend and designated test destination.

## 消息整行选择与转发（2026-12-18）

右键「选择」默认勾选触发消息。选框总在左侧，气泡、左右留白和群头像区域均由消息行处理。输入框保留草稿并以动画切换到操作栏。支持 Esc、零选禁用、切换会话退出、搜索收件人和明确确认。共用微信 forwarding.js 与 material.css，跨项目复用前须重新审查双方 docs/design 中的交互和平台约束，不能直接复制协议或原生逻辑。

个人工作区独立于旧版转发窗口。选中已确认且未撤回的消息，用 confirmedId 匹配，按展示顺序冻结 ID。SnowLuma 2.2.1-node 的 forward_friend_single_msg 和 forward_group_single_msg 按原消息查找媒体，逐条等待非零 message_id，失败时去掉已经确认的部分。合并使用 send_private_forward_msg 或 send_group_forward_msg 和有序 node.data.id。找不到原消息或超时均不自动重试。旧聊天组件继续使用已有的内容编码路径。

### 多收件人

显示联系人和群头像，按身份保持跨搜索选择，显式发送前可移除。选择行和菜单项避免点击波纹与背景过渡，保留底部操作栏过渡。QQ 0.2.5 按会话去重，逐个等待回执，失败时标明停止的收件人和进度。使用共享 md-context-action 消除默认 ButtonFace 灰块。 复用前重新审查两个项目的 docs/design。
