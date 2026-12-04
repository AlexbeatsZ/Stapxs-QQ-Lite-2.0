# Personal QQ workspace

## Scope

A quiet daily messaging surface over the existing authenticated OneBot connector,
contact/history stores, message renderer, relay and file-transfer implementation.
The classic settings remain reachable for connection management. Do not copy the
WeChat transport: QQ supports an ordered segment array; native files require their
mapped upload action. This design was reviewed against the WeChat frontend
interaction requirements on 2026-12-04.

## Navigation and QQ collection box

Recent chats, friends, groups and the collection box are distinct views. A group's
box membership is independent of unread state, mentions, pinning and notification
settings. Do not infer it from silence or mute. Explicit backend box metadata wins;
if unavailable, show unknown groups in the main list and explain that QQ membership
could not be synchronized. Account-scoped local overrides are explicit user choices
and are labeled as local. Moving a local entry never silently changes native QQ.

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
is bundled at `src/renderer/src/simple/material-icons-license.txt`.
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
