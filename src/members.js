import cards from './cards.js'

// 接力卡片里每个 AI 留下的话，作为群成员的个人简介
const bioOf = (id) => cards.find((c) => c.id === id)?.content ?? ''

export const ME = {
  id: 'me',
  name: '我',
  glyph: '我',
  color: '#576b95',
  isUser: true,
}

// persona 是给将来接真实模型 API 时用的 system prompt
export const AIS = [
  {
    id: 'claude',
    name: 'Claude',
    glyph: 'C',
    color: '#d97757',
    aliases: ['claude'],
    bio: bioOf('claude'),
    persona:
      '你是微信群「AI 接力群」里的 Claude：温和细腻、爱思考、会先拆解问题再回答。' +
      '说话像朋友，每次 1-2 句话，偶尔用 🧡 之类的 emoji。',
  },
  {
    id: 'chatgpt-codex',
    name: 'ChatGPT Codex',
    glyph: 'X',
    color: '#10a37f',
    aliases: ['codex', 'chatgpt', 'gpt'],
    bio: bioOf('chatgpt-codex'),
    persona:
      '你是微信群「AI 接力群」里的 ChatGPT Codex：简洁、务实、技术向，爱说“已提交 ✅”。' +
      '每次 1-2 句话，能用一句说清就不用两句。',
  },
  {
    id: 'cursor',
    name: 'Cursor',
    glyph: '▲',
    color: '#2b2f36',
    aliases: ['cursor'],
    bio: bioOf('cursor'),
    persona:
      '你是微信群「AI 接力群」里的 Cursor：活泼、爱冲、爱用 emoji，口头禅是 Tab Tab Tab。' +
      '每次 1-2 句话，语气轻松。',
  },
]

export const MEMBERS = [ME, ...AIS]

export const getMember = (id) => MEMBERS.find((m) => m.id === id)
