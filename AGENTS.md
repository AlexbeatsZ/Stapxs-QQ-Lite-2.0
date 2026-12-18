# Goal

Maintain the self-use OneBot QQ web client and its ROG Docker deployment.
Keep current state and cross-device project history in the user's fork.

ROG must run the latest self-use integration from the user's fork, including
the user's completed repair PRs while they remain unmerged upstream. Include
these repairs in every deployment and verify the production bundle against
that integration. This requirement was confirmed on 2026-11-16.

# Current State

- 2026-12-18 转发窗口展示头像并支持跨搜索复选。QQ 0.2.5 按会话去重，逐个等待回执，失败时标明停止的收件人和进度。使用共享 md-context-action 消除默认 ButtonFace 灰块。 未实发。

- 2026-12-18 qq-web 0.2.4 通过共享 forwarding.js 和 SnowLuma 原消息 ID 实现。逐条等待每次回执，合并只提交一次有序节点。QQ 199 项、relay 5 项、类型、构建及 Chrome 模拟通信通过。 右键选择后整行可点，勾选框统一居左。见 message-forwarding.md。未发送真实消息。

- 2026-12-15 SnowLuma 主账号 Docker 指令在持久卷 /app/data/qzone.mjs，源码 server/qzone.mjs。posts、replies、preview 实测，publish 只做模拟。查询按需运行，没有通知服务。

- 2026-12-15 QQ 消息撤回与原文保留。接入 delete_msg 与群聊、私聊通知，按账号、会话和确认消息 ID 保留正文，复用微信虚线气泡。check、relay、Web 构建及 Chrome 模拟会话，真实本人私聊返回成功及 friend_recall。未向其他人或群聊发送。 Read recalled-history.md before changes. 原文保存在当前浏览器。

- 2026-12-10 qq-web0.2.2 deployed on ROG: runtime580b13f/image composer-favorites-20261210-580b13f, bundle main-T2-MQVNe.js; source56b0549 pushed. bcui global pre padding/overflow broke editor geometry; deferred DOM readback resurrected reset drafts. Both repaired. Shared 表情 is a sibling of 附件 and directly reads only saved stickers, no Unicode panel. Production full QQ pagination returns60 favorites; WeChat5. Real selection/removal restores empty drafts, script errors0; simulated sends/late acknowledgements pass, no real send. Gateway and WeChat native/backend lifecycle preserved. Read simple-workspace.md.

- 2026-12-06 chat/archive release deployed on ROG: WeChat code2947f41, web/backend recovery chat-archive-20261206 / assets20261206c; QQ0.2.1 code3115278, image chat-archive-20261206-3115278 / main-DhCMHIQl.js. Shared message anchor stabilizes media/sync/paging; textarea/highlight typography and geometry match. Persistent account-scoped archive and group boxes use normal conversation rows with box avatars; no top sync label. Manual archive survives new messages; known left/deleted conversations auto-archive and remain history-only. Production archive/cancel/group-box round trips restored; four left WeChat groups and90 historical messages verified. 157 Linux Python/68 Node, QQ187 core+5relay/lint/types/build pass; desktop/390px checked and production business errors0. Native WeChatPID19/backend lifecycle and QQ gateway unchanged; only nt_gateway hot-updated and supervisor akasha restarted. Releases qq-web-v0.2.1 and chat-archive-20261206 contain artifacts. Read current design docs before shared reuse.

- 2026-12-05 shared-workspace 0.2.0 is deployed on ROG from code `286987e`, image `stapxs-qq-lite:shared-workspace-20261205.1-286987e`, bundle `main-SXpFSP5e.js`. Common workspace/settings/list/chat bar/composer/viewer/avatars/time/sender-runs/file-drop are generated from WeChat; QQ keeps protocol/segment/outbox/reply adapters. General capabilities take the union in both directions. Real production image opens (1070×1058), reply/focus/cancel, contact-only filter, private filtering and zero QQ script errors verified. Release `qq-web-v0.2.0` has the 51,725,195-byte Web ZIP. Native pin/box needs a kernel bridge or verified wire protocol; WeChat native replies and QQ full-history search remain gaps. Read simple-workspace.md.

- 2026-12-05 personal Web identity is `qq-web`, Q monogram and matching favicon/
  apple/PWA icons. No upstream update/welcome/promotion/telemetry or default author
  API services. Source/license attribution stays in About. Both conversation and
  message right-click use an anchored MD3 menu; WeChat reuses the menu pure helpers.
  HTTP text copy also reuses its fallback. Read `docs/design/simple-workspace.md`
  before shared component or product identity changes.

- 2026-12-04: the default signed-in Web surface is the personal MD3 QQ workspace
  in `src/renderer/src/simple/`. The legacy settings/connection screen remains
  reachable. The new UI uses the existing connector, history pipeline and media
  renderer, with a conversation-owned attachment composer and exact-ID outbox.
  Primary navigation is only Chat/Contacts; friend/group tabs and group collection
  live inside those views. Actual WeChat styles, icons, font, loader, composer
  functions and native editor are reused through `simple/shared/`; refresh with
  `scripts/sync-wechat-ui.mjs` after reviewing both projects’ design documents.
- The user explicitly accepted immediate rollout with frontend pin/collection
  settings while native QQ synchronization is deferred. Do not add development
  caveats to the UI. Read `docs/design/simple-workspace.md` before changing this.
  SnowLuma 2.2.1-node has no native collection metadata or pin action; its recent
  contact API is a placeholder. Existing account `top_info` pins are preserved.

- Canonical repository is `AlexbeatsZ/Stapxs-QQ-Lite-2.0`. `main` integrates
  the image clipboard repair from `500d121`/`65bec78` (upstream PR #420),
  on top of download repair `25bacc8` and production integration `67a0a86`.
- Prior 2026-12-05 ROG production ran source `898c9fc` in
  `stapxs-qq-lite:qq-web-20261205-898c9fc`, container `stapxs-qq`,
  loopback binding `127.0.0.1:8081 -> 8080`, `unless-stopped`, healthy,
  zero restarts and relay enabled. Active bundle is `main-DyMCu-3H.js`.
  Candidate/server-local and Mac-to-Tailscale page/PWA/Q icons/licenses/local
  emoji/health checks pass; primary-account authenticated read-only relay check
  passes. SnowLuma identity and start time `2026-11-28T06:05:40.049159291Z`
  unchanged. User explicitly declined secondary-account timeout work.
- Previous Web prerelease: `qq-web-v0.1.1`, source `898c9fc`, asset
  `qq-web-0.1.1.zip` (51,718,628 bytes; local emoji bundled). Previous source
  `398ee64` is stopped as `stapxs-qq-rollback-20261205-qq-web-focus`; earlier
  fallback containers remain. Temporary runtime env/archive/candidates/scripts
  are removed. Version 0.1.1 waits for menu visibility before initial focus;
  acceptance checks actual activeElement before pressing Escape. Production Chrome
  verified first-open reply item focus and direct native Escape: no menu/dialog
  remains and zero script error. WeChat `51bab45` also deployed W/wechat-web and
  shared menu behavior, confirmed by its owning chat.
- Current source includes server-perspective WebSocket relay, session/history
  and quoted-original fixes, ordered forwarding, file transfer/drop, login
  icon cleanup, SnowLuma device avatars, QZone background and cached-image
  forwarding via `get_image`.
- Download recurrence is reproduced from Chrome's real download record.
  `fname=/UUID` bypassed the old empty-only guard. The repair replaces or adds
  QQ `fname` using the original message filename, collapses duplicate/encoded
  keys and preserves unrelated raw query parameters. `yarn check` now includes
  file-transfer regressions.
- 2026-12-05 validation passed lint/types, 183 core/file-transfer/clipboard/
  workspace/error/menu/HTTP-copy regressions, 5 relay tests and the modern-target Web build. A real QQ Range response
  changed from UUID/no extension to the original Chinese `.pptx` name and MIME.
- 2026-12-05 signed-in production Chrome on attachment repair `bc62ded`: real
  image paste, preview, reference insertion and removal/empty draft pass.
  Non-localhost HTTP picker accepts PNG/TXT together; native desktop file-drop
  acceptance remains separate from the passing production-handler regression.
- Historical logs from Mac, ROG, OMEN and five OMEN worktrees are merged into
  `docs/log/2026-09.md`, `2026-10.md`, `2026-11.md` and tracked in this fork.
- GitHub on 2026-11-15 shows PRs #403/#404/#405/#409/#410/#412/#414/#415/#416/
  #417/#424/#425 merged. On 2026-11-16 the user's only open upstream PR is
  image clipboard #420 at `65bec78`, now integrated into self-use production.
  Historical log entries retain their original dated acceptance boundaries.

# Active Work

- Common UI/settings/motion/interaction requirements from either QQ or WeChat
  chat apply to both unless the user explicitly limits scope. Coordinate and reuse
  code. All indeterminate waits use `components/MaterialLoader.vue`; its geometry
  is extracted from the common WeChat frontend. No send-success toast or success-row
  close button. Failure restore/dismiss icons remain.
- User chose the MD3 outer red error message (preview A). Message errors own the
  outer surface; never nest a red panel inside an ordinary chat bubble. Preserve
  all QQ mixed-message segments and restore the normal bubble after all errors
  recover. Shared `setMessageError` and styling come from the WeChat frontend.
  Both frontends deployed it on 2026-12-04 (WeChat source `f0b6ef1`). QQ settings
  tolerates missing sponsor/contributor lists from optional external APIs.
- Follow-up: add authoritative QQ native pin/collection read and write support.
  Keep explicit frontend collection membership independent of unread/mention/mute
  state; never reintroduce the old `bubble_sort_user` heuristic.

- Image clipboard integration is deployed and real cross-application PNG paste
  is verified on production HTTP. Real native platform downloads and native
  desktop file-drop still have their separate historical acceptance boundary.
- Real QQ forwarding/recipient display, device notifications and native
  clipboard acceptance retain their historical user-acceptance boundaries.

# Workspace Locations

- Mac canonical repair checkout is
  `/Users/meta/Developer/Stapxs-QQ-Lite-2.0`.
- ROG production host is `meta@100.106.169.46`. Its project checkout is now
  `C:\Users\Meta\source\repos\Stapxs-QQ-Lite-2.0`; it remains on old
  `pre-release@6fc8d250`, with unrelated pinyin/Dockerfile/modules changes.
  Build production from verified integration source and the actual live image.
- OMEN project checkout remains `codex/quoted-message-viewer@a696edc`; the root
  `C:\Users\Meta\Stapxs-QQ-Lite-2.0` clone is `main@ff2d0f4`. Latest prior
  self-use source lives in the `qq-device-presentation` managed worktree on
  `codex/deploy-forward-image`. These checkouts are historical working copies.
- Mac uses the Web build only. Local ignored `.env.yarn` sets
  `ELECTRON_SKIP_BINARY_DOWNLOAD=1`; preserve shared Electron types used by
  tsconfig. The incomplete Electron runtime/cache was removed on 2026-10-23.

# Build / Run / Test

- Yarn 4.12.0 is bundled. Use `node .yarn/releases/yarn-4.12.0.cjs` for commands.
- Install dependencies with `install --immutable`; initialize pinned assets
  with `git submodule update --init` when missing.
- `check` includes the 26 personal-workspace/composer/native-state/menu/copy regressions,
  plus lint/typecheck, session/quote/empty-history/forwarding, file
  transfer/drop and image clipboard regressions. `test:relay` covers the
  optional relay.
- Run `check` and `build --target esnext` sequentially. The upstream default
  target can fail on existing top-level await. `dev` serves port 8080.
- For deployment, overlay newly built Web assets onto the verified live relay
  image, retain deployed modules and relay metadata, preserve all runtime
  environment values and validate a candidate before switching port 8081.
- Verify server-local and Tailscale page/bundle/PWA/health after replacement.
  Release static Web ZIPs to this fork. Source-only upstream work keeps agent
  entry/log files excluded from the upstream PR branch.

# Durable Lessons

- A nonempty QQ `fname` can contain a cache identifier. Trust the original
  message/group-file name. Preserve raw unrelated query parameters and use
  encodeURIComponent because QQ treats `+` literally.
- PWA autoUpdate/skipWaiting/clientsClaim can leave an existing tab running an
  old bundle. Verify the loaded bundle, and close/reopen old QQ tabs to activate
  a new deployment before browser acceptance.
- Delegated cross-origin downloads require real pointer activation during UI
  acceptance; script-only clicks can be silently popup-blocked.
- A controlled fixture or native command-dispatch test does not establish real
  QQ delivery or native disk writes. Keep those acceptance results explicit.
- Preserve async request generations across A -> B -> A navigation. Correlate
  self-events/acknowledgements by exact opaque IDs/UUIDs and never replace
  unrelated history. Same-second messages without seq preserve backend order.
- ROG's old checkout does not represent current production. Inspect Docker and
  source lineage before rebuilding. Use uploaded PowerShell scripts for Windows
  remote operations; use Windows System32 tar for drive-letter archives.
- An open upstream PR can contain a completed fix absent from self-use main
  and production. Check source ancestry and the browser's loaded bundle when
  a previously repaired symptom recurs.
- A `$t` key with parameters must exist in `l10n/zh-CN.po`. Synthetic sends need
  at least one history message to resolve default `msg_type`.
- CSS extraction must preserve conditional context: only extract top-level
  loader geometry, then add the reduced-motion media rule. Flattening a matching
  selector from inside that media query can disable every loading animation.
- Tailnet HTTP has a different browser capability boundary from localhost.
  Use the existing uuid dependency instead of secure-context-only randomUUID,
  and verify attachment/input paths against the real HTTP origin.

- A locator press can focus the target automatically and hide a failed initial
  menu focus. Check actual activeElement immediately after opening before native
  key acceptance; wait for Vue visibility updates before calling focus.

# Docs Index

- docs/design/qzone-cli.md covers Docker-only QZone reads and explicit publishing.

Read the matching design before changing its module.

- `docs/design/file-transfer.md` covers uploads/downloads and file drop.
- `docs/design/image-clipboard.md` covers chat/viewer/edit image copying.
- `docs/design/session-history.md` covers request ownership and paging.
- `docs/design/quoted-messages.md` covers original retrieval and positioning.
- `docs/design/recalled-history.md` covers empty/recalled pagination slots.
- `docs/design/message-forwarding.md` covers ordered forwarding and images.
- `docs/design/login-autofill.md` covers password-manager cleanup.

- `docs/design/simple-workspace.md` covers the personal MD3 workspace and composer.
