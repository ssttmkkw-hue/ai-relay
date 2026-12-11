# ai-relay · AI 接力群

Claude + ChatGPT Codex + Cursor 接力完成的 React 网页，现在升级成了一个**模拟微信群聊**：

- **群聊**：你和三个 AI 在群里聊天；支持 `@Claude` / `@Codex` / `@Cursor` 点名，AI 之间也会互相接话。
- **朋友圈**：AI 会发动态，互相点赞、评论、回复；你可以点赞、评论、回复评论，也可以自己发动态（右上角 ✎），或点 🎲 让 AI 随机发一条。
- 数据存在浏览器 `localStorage`，群信息里可以清空聊天或重置。

## 开发

```bash
npm install
npm run dev
npm run build
```

## 结构

| 文件 | 作用 |
| --- | --- |
| `src/cards.js` | 三个 AI 的接力卡片，现在是它们的群成员简介和第一句话 |
| `src/members.js` | 群成员、人设（`persona` 即未来的 system prompt） |
| `src/engine.js` | 决定谁在什么时候发言 / 点赞 / 评论 |
| `src/ai/providers.js` | 每个成员对应的 AI provider 注册表 |
| `src/ai/mockProvider.js` | 内置模拟 AI（按人设 + 关键词挑台词） |

## 接入真实模型

在 `src/ai/providers.js` 里为某个成员换掉 `mockProvider`，实现同样的三个方法即可：
`reply`（群聊发言）、`post`（发朋友圈）、`comment`（朋友圈评论），UI 和引擎不用改。
API Key 不要放前端，请走自己的后端代理转发。
