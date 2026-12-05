# qq-web

个人自用的 QQ Web 前端。聊天、联系人和群收纳使用简洁的 Material 3 界面，
通过现有 OneBot 连接读取消息与发送图文/文件。

- 固定 Q 应用图标和 qq-web 名称，提供浅色、深色和跟随系统。
- 与 wechat-web 共享界面、编辑器和反馈组件；两边保留各自的协议适配。
- 附件支持选择、粘贴、拖放和行内引用；草稿按账号及会话隔离。
- 表情资源本地发布；不检查上游更新、公告，不上报遥测，不显示推广弹窗。
- ROG 部署保留现有 QQ 网关、登录状态及服务器 WebSocket relay。

## 开发

使用仓库自带的 Yarn 4.12.0：

```sh
node .yarn/releases/yarn-4.12.0.cjs install --immutable
node .yarn/releases/yarn-4.12.0.cjs dev
node .yarn/releases/yarn-4.12.0.cjs check
node .yarn/releases/yarn-4.12.0.cjs test:relay
node .yarn/releases/yarn-4.12.0.cjs build --target esnext
```

图标由 `python3 scripts/generate-web-icons.py` 生成。设计与实际验收边界见
`docs/design/simple-workspace.md`；生产状态见 `AGENTS.md`。

## 来源和许可

本项目复用 Stapxs QQ Lite 的连接、消息与媒体基础，以及 Akasha-WeChat 的前端组件，
并非全部代码从零编写。保留原有源码版权说明，项目遵循 AGPL-3.0-only。
原项目、字体和图标来源集中在应用“许可与来源”和 `src/renderer/public/licenses/`。
