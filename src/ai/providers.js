// AI 提供者注册表：每个群成员对应一个 provider。
//
// provider 接口（全部返回 Promise<string | null>，返回空表示这次不说话）：
//   reply({ member, members, messages, trigger })      群聊发言
//   post({ member, members, recentPosts })             发朋友圈
//   comment({ member, members, post, replyTo, event }) 朋友圈评论
//
// member.persona 就是现成的 system prompt。
// 后续接真实模型：新建一个 createApiProvider({ endpoint, model, ... })，
// 在这里按成员 id 换掉 mockProvider 即可，UI 和引擎都不用改。
// 注意：不要把 API Key 打进前端代码，请通过自己的后端代理转发。
import { mockProvider } from './mockProvider.js'

const registry = {
  claude: mockProvider,
  'chatgpt-codex': mockProvider,
  cursor: mockProvider,
}

export const getProvider = (memberId) => registry[memberId] ?? mockProvider
