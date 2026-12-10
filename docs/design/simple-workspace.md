# Personal QQ workspace

## Scope

A quiet daily messaging surface over the existing authenticated OneBot connector,
contact/history stores, message renderer, relay and file-transfer implementation.
The classic settings remain reachable for connection management. Do not copy the
WeChat transport: QQ supports an ordered segment array; native files require their
mapped upload action. This design was reviewed against the WeChat frontend
interaction requirements on 2026-12-04.

## Navigation and QQ collection box

The primary navigation contains exactly Chat and Contacts. Contacts has internal
Friends/Groups tabs: friends retain QQ categories, while groups have collapsible
outside-box and inside-box sections. The collection box is a nested Chat list
with a back button; it is not a third primary navigation destination. Appearance
and connection settings live in the account menu.

A group's box membership is independent of unread state, mentions, pinning and
notification settings. Never infer it from silence or mute. An authoritative
provider supplies explicit metadata; account-scoped local overrides are explicit
user choices. The accepted interim rollout below governs the current UI.

## Transcript and composition

Private messages have no avatars. Incoming group sender runs share a bottom-sticky
avatar constrained by the run. Sender changes, service messages, 10-minute gaps and
UTC+8 date changes split runs. Outgoing messages align right with time and status.

The native textarea owns composition, selection and undo. An inert backdrop colors
valid attachment references. Paste, picker and drop stage files above the input;
`[[picture 01]]` / `[[file 01]]` are stable references. `[[` opens keyboard completion.
Each repeated reference sends again; unreferenced attachments append once. Brackets
pair/wrap selected text without interfering with IME. Every conversation owns its
draft and attachments, in memory only. A single submit captures its destination.

The deployed Tailnet URL is ordinary HTTP. Do not call `crypto.randomUUID()`
directly in attachment staging, local outgoing rows or stream upload IDs: it is
unavailable there even when it works on localhost. Use the existing `uuid` v4
dependency, whose browser fallback uses `crypto.getRandomValues`. Verify file
selection and real image paste over a non-localhost HTTP origin. A localhost
preview and Node's full Web Crypto API do not establish that compatibility.

Prepare each attachment once, then execute the ordered plan. Adjacent text/image
segments are sent together. Native files split the plan into sequential sends.
Stop at the first failure, keeping the unsubmitted suffix recoverable. Never resend
already accepted steps on retry. A timed-out request has uncertain outcome and is
not automatically retried. Exact returned message IDs are the only deduplication
key against history/self-events. An API success is “已发送”, never a read receipt.

## Presentation

Telegram's rail/list/transcript layout with MD3 blue tonal surfaces, round controls,
state layers, accessible focus, reduced-motion support and a morphing loading shape.
Navigation SVG paths use Google Material Icons Round (Apache-2.0); its license
is shipped at `public/licenses/material-icons-license.txt`, together with Roboto OFL and the reuse notice.
Mobile has full-screen list/chat navigation. Retain image viewing, replies, history,
copy, file downloads and essential contact/group info. Space feeds, alternate chat
modes and cosmetic extras do not belong in the daily surface.

## Native state acceptance boundary

The running SnowLuma 2.2.1-node was queried read-only on 2026-12-04:
`get_group_list` returned seven groups with no box or pin metadata;
`get_friends_with_category` returned five categories. The bundled source explicitly
implements `get_recent_contact` as `[]` and exposes no conversation-pin mutation.
Its public contact/protocol implementation was also inspected. Do not assume an
upgrade, ordinary group-notification mask, mute setting, or native account login
provides these missing fields. The QQ gateway has not been restarted or modified.

Native sessions use an optional, explicit `native_sessions` path mapping. `read.name`
must return `data.sessions` (or an array) of `{id,type,pinned?,boxed?}`, where type is
`user` or `group` and the flags are booleans supplied by an authoritative provider.
`pin.name` accepts `{id,type,pinned}` and is followed by a fresh read; rejected or
stale responses never establish success. No such map is enabled for SnowLuma.
Local `top_info` does not enter the new workspace's native pinned section.

The frontend fixture has synthetic native state and is development-only. Fixture
screenshots demonstrate layout, not successful real-account native synchronization.
Keep the current production entry unchanged until native synchronization is ready,
unless the user explicitly chooses to switch to the limited frontend first.


### Accepted interim rollout (2026-12-04)

The user chose immediate deployment while native metadata remains deferred, and
explicitly requested that development-status caveats stay in developer logs rather
than the personal UI. Pin/unpin therefore falls back to the existing account's
`top_info`, preserving prior local pins; collection moves use the account-scoped
local override. The optional authoritative provider wins once implemented. These
fallbacks are not evidence of native QQ synchronization. Keep researching native
read/write as follow-up, without blocking this accepted frontend release.

## Reusing the WeChat frontend

The user explicitly asked both chats to coordinate and reuse the frontend.
AlexbeatsZ/Akasha-WeChat `69a1f1b` is the stable Material baseline, confirmed by
its owning chat. Reviewed 2026-12-04 files also include subsequent additive native
pin/transcript selectors. `scripts/sync-wechat-ui.mjs <frontend/static directory>`
maintains repository-owned runtime copies in `simple/shared/`; temporary source
locations are never imports or production dependencies.

Reused actual code includes app/material CSS (selectors mechanically scoped),
Material icon renderer/registry, the seven-shape Expressive loading animation,
licensed Roboto, attachment occurrence/completion/send-plan functions and
`createComposerEditor`. The editor owns the textarea, inert backdrop, completion,
IME-safe brackets and native undo. Vue adapts only lifecycle cleanup with an
AbortController and the native insertion transaction. QQ keeps its draft/outbox,
protocol mapping, upload handling and exact-message-ID reconciliation.

`wechat-adapter.css` bridges QQ's media-renderer markup and layout while retaining
the common visual components. Never copy WeChat native locks, database identities,
HTTP endpoints or outgoing-record heuristics. Before any refresh, reread and
reassess **both projects' docs/design/**; the sync script is a copying mechanism,
not approval to import changed assumptions. Verify composition and mobile layout
after refreshing. License files must remain in the built public assets.

## Theme and message-link compatibility

Account settings expose explicit Light/Dark/System choices and persist the choice.
System follows prefers-color-scheme changes. Akasha tokens provide both palettes;
message links use the accessible on-container semantic on white and tonal bubbles.
The legacy QQ `.message-mine a` rule declares inverse white with `!important`;
normal generic anchor overrides cannot win. Keep the workspace-scoped explicit
`a[href]`/`a[data-link]` override, link icon and mentions in `wechat-adapter.css`.
Check actual computed incoming/outgoing link colors in both themes after refreshing
legacy renderer or common CSS. Native media-viewer dark backdrops are intentional.

## Loading and shared feedback

All runtime indeterminate waits use `components/MaterialLoader.vue`. Its CSS is
extracted by the same WeChat sync script from the actual Expressive seven-shape
geometry into `simple/shared/loader.css`, with reduced-motion handling. The global
component also works outside the workspace in startup, the connector, media viewer,
voice/music, quotes, file-task dialogs and legacy settings paths. Known upload/
download progress retains its determinate progress bar alongside the shared loader.
Contact-list wait state follows actual friend/group/category requests and settles
on response or an explicit timeout error, rather than a decorative delay.

Common rules received from the user via the WeChat chat apply to both frontends:
no success toast for sends, no close icon under successful messages; successful
rows keep time/check only. Failed/uncertain sends keep restore and dismiss icons.
The current QQ composer already follows these rules. Future common UI/settings/
motion requirements apply to both unless the user scopes them to one client.

## Shared Material error feedback

`components/MaterialError.vue` wraps the actual WeChat `setErrorState` helper.
The sync script imports error/loading helpers and extracts global feedback CSS
from the same reviewed material.css; Light/Dark error-container and its on-color
therefore stay shared. Errors include an icon and readable text. Retry is attached
only when the actual read/download operation can run again. Contact/history,
message-image/fullscreen-image and file-task errors use this container. A failed
message image gets adjacent feedback; never erase the parent message DOM, which
can contain other text/images. Image-viewer failure settles loading and exposes
retry; stale image callbacks cannot alter another selected image. Upload retries
remain an explicit draft restore/send, avoiding accidental duplicate messages.

### Chosen outer error surface (2026-12-04)

The user selected preview A and authorized deployment in the QQ chat. A message
error is the outermost red MD3 container, with no ordinary white/blue bubble
surrounding another red layer. Reuse WeChat `setMessageError` for the warning
heading and read-retry button, and its Light/Dark semantic colors and typography.
Failed local sends also own the same outer error surface; keep their original
content, reason, restore and dismiss actions, without automatic resending.

QQ messages can mix text and several images. Keep the renderer DOM and each
image's adjacent feedback node: `:has(.md-image-error)` promotes the actual
`md-message-wrap` to the outer error surface, while the inner feedback has no
background, border, radius or padding. The marker stays during a retry; after
the last failed image recovers, normal message presentation returns. A successful
image never removes another image's error, the message text or its timestamp.
Browser image failures have no reliable detailed cause; do not invent a checksum
or server error that was not reported by QQ.


## Personal identity and menus (2026-12-05)

The public Web product is `qq-web`, with a Q monogram. WeChat uses `wechat-web`
and W. Keep a fixed browser title and matching SVG/favicon/apple/PWA icons;
notifications and login must not replace them with old product branding.
The code remains a derivative of Stapxs QQ Lite; retain copyright headers,
AGPL source/license notices, and the reviewed WeChat/Material/Roboto attribution
in the shipped About/License resources. Product identity is independent from
source attribution. No upstream releases, announcements, sponsor requests,
welcome promotions, fake startup slogans, or telemetry run in the personal app.
The QFace assets are bundled locally. Link previews, map loading and music lyrics
need an explicitly configured service, with no default upstream author endpoint.
Internal compatibility keys and the QQ/relay protocol remain unchanged.

Conversation and message actions use a small MD3 context menu at the pointer
(or long-press position), never a centered modal or blocking backdrop. The
repository-owned `shared/context-menu.js` is shared with WeChat. Vue's
`ContextMenu.vue` adapts lifetime/focus: clamp to the viewport, close on outside
pointer/scroll/resize/Escape, support Home/End/arrows and Shift+F10 for a focused
conversation, and restore focus on Escape. Account settings and About remain
ordinary dialogs. Preserve the pin/collection semantics above.

Message text copy reuses WeChat's `copyMessageText` with only DOM creation
adapted, in `shared/clipboard.js`. On Tailnet HTTP the Clipboard API is absent;
select a temporary read-only textarea during the actual menu click and use the
browser copy command. Remove it and restore focus in finally, and only report
success when the API or command actually succeeds. Tests cover secure API,
HTTP fallback and refusal. Reassess both projects' docs/design before any future
shared refresh; do not blindly copy transport or native account assumptions.

Vue menu focus must wait for the visibility update to commit (a second nextTick
in placement). Focusing while visibility:hidden is still applied can silently
fail. Browser acceptance must inspect activeElement immediately after opening;
locator.press on a menuitem itself focuses it and can mask this failure.


## Shared workspace and bidirectional parity (2026-12-05)

The UI is a union of QQ and WeChat general capabilities. WeChat's current
presentation is the common baseline, and QQ-only general interactions must also
flow back into that common source. A missing backend capability is a tracked
protocol gap; never delete an existing QQ feature to hide it.

The canonical Akasha frontend now owns workspace.js (rail/list/settings/chat bar),
composer-ui.js (composer/menus/staged cards), image-viewer.js and its real markup,
avatars, sender-run boundaries, fixed UTC+8 clocks, file drop and existing editor,
icons/loading/error/styles. The sync script generates repository-owned ES modules
and scoped CSS. Vue renders its QQ segment bodies and projects protocol state into
those shared components. Shared DOM sits in dedicated Vue-owned mounts so teardown
and hot reload never remove Vue fragment markers. Re-review both docs/design
before refreshing; transport, native ownership and async behavior remain separate.

The contact dropdown appears only in Contacts: All, Private, Group, Official &
Service. The last category currently has no QQ provider data. Messages always
show all supported conversation types; collection remains a nested list. The rail
shows account avatar, settings and connection with the same typography. QQ's
connection opens its real connection settings; WeChat's opens its private Docker
desktop. Existing QQ reply segments, local pin/collection and exact-ID outbox stay.

The new QQ workspace previously passed no imageListHeader to MsgBody; imgClick
silently did nothing. It now provides the actual shared viewer and a single-image
fallback, with gallery/rotate/zoom/copy/download. Built-in face images retain 24px
inline geometry instead of inheriting large chat-image sizing. Every message has
persistent HH:mm, full UTC+8 date/time title and an accessible sending-time label.

### Native QQ backend investigation

ROG still runs SnowLuma 2.2.1-node. On 2026-12-05 its source and the available
2.4.2 source were examined. get_recent_contact is deliberately an empty placeholder;
the hook client exports packets/login/receipt operations, not a QQ kernel service
invocation. Adding OneBot action names alone cannot implement native session state.
The inspected kernel-based implementation exposes getRecentContactListSnapShot and
setContactListTop on NodeIKernelRecentContactService; SnowLuma has no equivalent
bridge. Group collection has no verified field/action in either inspected public
contract; do not substitute message masks/mute state or invent a protobuf command.

SnowLuma's checked-in license permits non-public personal modifications but requires
written permission for public modified distributions. A usable self-use fork must
therefore remain private and needs a QQ kernel bridge or verified wire protocol,
read-back checks, account isolation and deployment acceptance. No gateway restart,
login change, metadata write or public derivative was performed by this audit.
WeChat native reply and QQ whole-history search remain separate backend gaps.

## Reading position, composer geometry and conversation removal (2026-12-06)

`transcript-scroll.js` is the shared owner of transcript scrolling. Capture the
first visible message ID and viewport coordinate before DOM changes, restore
synchronously before paint, and observe the content/viewport for late image,
voice, font and composer layout. An image below the reader never contributes a
height correction. Actual user scroll establishes a new anchor; only a reader
within 24 px of the end follows new content. Quote location, older paging and
jump-to-latest use this same owner. The QQ panel declares `data-scroll-owner` so
the legacy 200 ms pagination callback cannot apply a competing scroll.
WeChat skips transcript rebuilding when the projected messages/hasMore are
unchanged; SSE heartbeat/media changes must not reset players or scroll by themselves.

The native textarea and inert highlight must have identical text shaping and
fractional content width: explicitly disable text-autospace, kerning and ligatures
in both, reset mark geometry/font, subtract only the textarea scrollbar width,
observe resizing and repaint after fonts load. QQ's inherited `text-autospace:normal`
previously affected the DOM mirror differently from the native text control.
Keep native selection, IME, brackets and undo; `focus({preventScroll:true})` avoids
moving the page while editing. Verify mixed CJK/Latin, attachment references,
multiline, internal scrolling and narrow viewport after regenerating shared code.

`conversation-archive.js` owns account-scoped archive membership and remembers
only conversation identity, display metadata and last preview. “归档对话” is an
explicit persistent choice, with a separate nested archive box containing both
private and group conversations. New messages and opening an archived conversation
do not undo that choice. “取消归档” returns an active conversation to Messages or
its existing group collection. The archive entry is separate from the group box.

Native removed sessions, left rooms and deleted friends are retained as automatic
archive records with their history and explanatory state. They cannot send or be
unarchived while membership remains inactive. Restoring real membership clears the
automatic reason, but an independent manual archive still applies. Contact refresh
never erases the historical cached conversation identity. The snapshot is scoped
by signed-in account and has no transport credentials. Review both repositories'
docs/design before reusing these modules; copying the generator output does not
authorize copying protocol assumptions.

### Collection row presentation (2026-12-06)

Archive and group boxes use the same shared row builder as conversations: normal avatar slot (box icon), title, count preview and trailing column. No special flex tile. Remove the conversation-list live-sync label and its empty strip; connection state remains in the rail/settings. Review both design documents before refreshing shared sources.


## QQ editor integration and saved stickers (2026-12-10)

The shared editor really is generated from WeChat, but QQ additionally loads bcui.
Its global `pre {padding:0!important;overflow:visible!important}` overrides the
mirror independently of the native textarea. `wechat-adapter.css` must restore
both clipping and the shared 10px/6px (700px breakpoint) padding. Compare actual
computed styles in the loaded production page; identical copied CSS is insufficient.

Only native input/composition callbacks read the textarea into the draft.
Programmatic reset, removal and conversation switching call `renderDraft` to
project the owning state into the native input, resize it and repaint the mirror.
Submission clears both synchronously before dispatch; deferred DOM readback can
otherwise resurrect the captured text. A late acknowledgement never clears a newer
draft. Vue scheduler regressions cover these boundaries.

Attachments and saved stickers are sibling composer buttons. Opening 表情 directly
reads only the current account's saved stickers; there is no Unicode emoji picker
or category choice. QQ uses its existing `roaming_stamp` mapping (`fetch_custom_face`),
including full-list pagination and native reverse ordering. A choice stages the
native HTTPS custom-image resource in the ordered draft with `subType:1`, never
sending merely on selection and never downloading via browser CORS. WeChat reads
its actual favorite-order table, not every historical emoji. The shared UI rejects
late closed-panel results and account changes. Native sticker delivery remains
separate from read/staging acceptance. Re-review both projects' docs/design before
refreshing generated shared modules; do not blindly copy protocol/native logic.
