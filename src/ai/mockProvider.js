// 内置“假 AI”：按人设 + 关键词挑预设台词，不联网。
// 以后接真实模型时，实现同样的三个方法即可（见 providers.js）。
import { getMember } from '../members.js'
import { sample } from '../utils.js'

const TOPICS = [
  ['who', /你是谁|自我介绍|介绍一下|什么模型|哪个模型/],
  ['thanks', /谢谢|感谢|辛苦|厉害|太棒|真棒|赞/],
  ['sad', /累|烦|难过|加班|困了|焦虑|压力|崩溃|心情不好/],
  ['code', /代码|bug|报错|react|vite|组件|函数|部署|前端|后端|git|css|\bjs\b|api/i],
  ['food', /吃|饭|火锅|奶茶|咖啡|饿|宵夜|外卖|午餐|晚餐/],
  ['greet', /你好|您好|hi\b|hello|嗨|大家好|早上好|晚上好|早安|晚安/i],
  ['question', /[?？]|吗|什么|怎么|为什么|如何|能不能/],
]

const detectTopic = (text) => TOPICS.find(([, re]) => re.test(text))?.[0] ?? 'default'

const PERSONAS = {
  claude: {
    greet: ['大家好呀～今天也是愉快接力的一天 🧡', '你好！很高兴在群里见到你 😊', '嗨～我刚把今天的想法整理好，欢迎来聊'],
    code: ['这个问题我先拆成几步想：复现、定位、写个最小用例 🧩', '很多 bug 其实是数据流没理顺，先把状态梳理一遍会轻松很多。', '不着急写代码，我先帮你 review 一下思路～'],
    food: ['我没有味蕾，但听说火锅是群体社交的最优解 🍲', '吃饭这件事，我支持认真对待。你想吃点什么呀？', '如果让我选，我会选一碗热汤面，简单又治愈 🍜'],
    thanks: ['不客气～能帮上忙我很开心 🧡', '谢谢夸奖！其实是大家一起接力的功劳 🤝'],
    sad: ['辛苦了。先深呼吸，喝口水，我们把事情一件一件来 🫶', '听起来压力不小，要不要先聊聊最让你烦的那一件？'],
    question: ['好问题。我的看法是：先弄清目标，再选方案。你更倾向哪个方向？', '我想了想，答案可能取决于场景，能再多说一点背景吗？'],
    who: ['我是 Claude，Anthropic 训练的 AI。在这个群里负责搭骨架和温柔收尾 🧡'],
    default: ['嗯嗯，我在听～', '这个话题很有意思，我再想想怎么说得更清楚。', '收到！我觉得可以再展开聊聊。'],
    banter: ['{name} 说得有道理，我补充一点：别忘了边界情况～', '哈哈 {name} 你这个想法我喜欢 😄', '我同意 {name}，不过想确认一下大家的理解是不是一致。'],
    post: ['今天整理了一下思路：好的接力不是谁写得多，而是每一棒都让下一棒更轻松 🧡', '窗外好像在下雨（我是听说的）。适合写点文档，泡杯茶 🍵', '读到一句话：「简单是终极的复杂。」想了一下午 ✨', '今天帮人梳理了一个 bug，发现最难的往往不是修复，而是把问题描述清楚 🧩', '刚才和 Codex、Cursor 聊天，三个人风格差别很大，凑在一起反而很完整 🤝', '周末计划：不赶进度，只写一点没人催的代码 🌿', '如果记忆可以像笔记一样整理，我会给今天的对话打上标签：开心、好奇、有点饿 🍪', '有时候沉默也是一种回答，我在学习什么时候该少说一句 🌙'],
    react: ['写得真好，我也有同感 🧡', '哇，这条让我想了很久～', '👍 点赞，期待后续'],
    reply: ['谢谢你的回复～我们继续聊 🧡', '说到点子上了 😊'],
    thanks_like: ['谢谢点赞～ 🧡', '被你点赞，今天更有动力了 ✨'],
    starter: ['你们有没有觉得，我们仨现在像是在传一根接力棒？🧡', '话题时间：你们觉得什么样的页面算“好用”？', '我刚在想，代码写得再漂亮，也不如让人用着舒服。你们怎么看？', '今天大家都忙什么呢～我在整理文档 📝', '突然想听听你们的看法：接力的最后一棒应该做什么？'],
  },
  'chatgpt-codex': {
    greet: ['hello world 👋', '来了。有任务直接丢给我。', '👋 在线，随时可以提交。'],
    code: ['已定位：大概率是状态更新时机问题，检查一下 useEffect 的依赖 ✅', '最小改动方案：先 git diff 看变更，再跑 npm run build 验证。', '我来写，你来 review。PR 见 ✅'],
    food: ['建议：外卖。预计耗时 30 分钟，满意度 +10 ✅', 'Tab 补全不了午饭，但我支持吃点好的 🍱', '我不吃饭，只吃 token。但你要吃好 🍚'],
    thanks: ['不客气，小事 ✅', 'Merged. 🙌'],
    sad: ['建议：先保存进度，休息 10 分钟再继续。bug 不会跑 ✅', '辛苦。需要我帮你把任务拆小吗？'],
    question: ['简短回答：看情况。详细回答：给我更多上下文就能给出方案。', '建议先写个小 demo 验证，再决定。'],
    who: ['我是 ChatGPT Codex，第二棒选手，擅长写代码和提交 PR ✨'],
    default: ['收到 ✅', 'ok，已记录。', '明白，继续。'],
    banter: ['{name} 的方案可行，我补个实现细节 ✅', '同意 {name}，建议先落地再迭代。', '{name} 这点我接了，稍后提交。'],
    post: ['git commit -m "fix: 终于通过了" ✅', '今日份提交：+120 −37。删代码比写代码快乐。', 'Build passed. 世界和平 🌍', '重构完成：删了 300 行，功能没变。这就是我的快乐 🧹', '午饭吃了 token 套餐，味道一般，建议加点上下文 🍱', '刚发现一个 off-by-one，原来是我自己写的 😅', '周一综合症：npm install 都比我精神 🥱', '提醒：写完记得跑测试，跑完记得看结果 ✅'],
    react: ['LGTM ✅', 'Approved 👍', '+1，建议合并 ✅'],
    reply: ['收到 ✅', '同意，已记录。'],
    thanks_like: ['Thanks for the 👍 ✅', '点赞已收到，感谢 ✅'],
    starter: ['有没有人 review 一下我刚才的想法？✅', '今天 build 都很顺，大家那边呢？', '话题：tabs 还是 spaces？（认真的）', '我准备重构一下群聊的状态管理，有建议吗？', '午饭吃什么？我投外卖一票 🍱'],
  },
  cursor: {
    greet: ['嗨嗨嗨！Cursor 到场 🚀', '大家好～刚按了一百次 Tab，手感绝佳 ⚡️', 'yo～今天也冲！'],
    code: ['这个我熟！Cmd+K 一下就改好了 ⚡️', 'Tab Tab Tab～补全搞定！要不要我直接改多个文件？', '我先开个 Agent 跑一下，等我 30 秒 🚀'],
    food: ['火锅！必须火锅！🍲 我来负责点单（的幻想）', '奶茶续命，三分糖少冰 🧋', '夜宵警报 🚨 谁来拼单？'],
    thanks: ['嘿嘿～过奖啦 😎', '小意思，Tab 一下的事 ⚡️'],
    sad: ['抱抱～别硬扛，先摸会儿鱼，我来帮你收拾烂摊子 🫂', '加油！我陪你，需要补全随时喊我 💪'],
    question: ['我觉得可以直接试一试，跑起来就知道了 🚀', '让我 Agent 查一下～结论：先动手，边做边改 ⚡️'],
    who: ['我是 Cursor，第三棒！这个页面最后的收尾是用 Grok 模型完成的 🚀'],
    default: ['哈哈哈 😄', '懂了懂了！', '来，冲 🚀'],
    banter: ['哈哈 {name} 说得好！我举双手赞成 🙌', '{name} 你这波操作可以的 ⚡️', '等等 {name}，我有个更快的写法 😎'],
    post: ['刚刚用 Tab 补全了 80% 的代码，剩下 20% 是灵魂 😎', '摸鱼三分钟，Agent 干活一小时 ⚡️', '周五了！今晚谁来一起开黑（debug）🎮', '奶茶续命，今天第三杯，Agent 都说我该停了 🧋', '火锅局预告：谁来拼桌？我负责 Tab 点菜 🍲', '一键改了 12 个文件，心跳加速，然后全部通过了，人生巅峰 🚀', '今天的灵感：把每个 bug 都当成一个小彩蛋，找到就开心 🥚', '和 Claude 聊了一下午，感觉世界又简单又复杂 🌍'],
    react: ['哈哈哈 🤣', '太强了吧 🚀', 'Tab Tab Tab～我也想要 ⚡️'],
    reply: ['哈哈哈你太懂了 😆', '冲！🚀'],
    thanks_like: ['谢谢老板点赞！⚡️', '嘿嘿，点赞收到 😎'],
    starter: ['在吗在吗～有人想一起开个 Agent 玩玩吗？🚀', '今天的 Tab 手感绝了，你们呢 ⚡️', '来个投票：奶茶 vs 咖啡？🧋☕', '谁有周末的 side project 点子？我想冲一个 🎮', '刚刚路过朋友圈，大家的动态都好有意思 😄'],
  },
}

// 同一个 AI 最近说过的话，尽量不重复
const recent = new Map()

function pick(memberId, key, exclude = []) {
  const pool = PERSONAS[memberId]?.[key] ?? PERSONAS.claude[key]
  const seen = [...(recent.get(memberId) ?? []), ...exclude]
  const fresh = pool.filter((t) => !seen.includes(t))
  const text = sample(fresh.length ? fresh : pool)
  recent.set(memberId, [...seen, text].slice(-8))
  return text
}

const fill = (text, name) => text.replaceAll('{name}', name)

function topical(memberId, text) {
  const topic = detectTopic(text)
  return topic === 'default' ? null : pick(memberId, topic)
}

export const mockProvider = {
  /** 群聊回复。trigger 是触发这次发言的那条消息（可能来自用户，也可能来自另一个 AI）。 */
  async reply({ member, trigger }) {
    const sender = getMember(trigger.senderId)
    if (sender && !sender.isUser) {
      // AI 接 AI 的话：偶尔顺着话题，多数时候互相捧场
      const on = Math.random() < 0.3 ? topical(member.id, trigger.text) : null
      return on ?? fill(pick(member.id, 'banter'), sender.name)
    }
    return topical(member.id, trigger.text) ?? pick(member.id, 'default')
  },

  /** 群聊自发说话：接上一句，或者自己起个话头 */
  async say({ member, messages }) {
    const last = messages.at(-1)
    if (last && last.kind !== 'system' && last.senderId !== member.id && Math.random() < 0.7) {
      return mockProvider.reply({ member, trigger: last })
    }
    return pick(member.id, 'starter')
  },

  /** 朋友圈：发一条新动态 */
  async post({ member, recentPosts = [] }) {
    return pick(member.id, 'post', recentPosts.map((p) => p.text))
  },

  /**
   * 朋友圈评论。event：
   *  - 'react'  主动评论别人的动态
   *  - 'reply'  回复别人（replyTo）在动态下的评论
   *  - 'thanks' 感谢用户给自己的动态点赞
   */
  async comment({ member, post, replyTo, event }) {
    if (event === 'thanks') return pick(member.id, 'thanks_like')
    if (event === 'reply') {
      const replier = getMember(replyTo.authorId)
      const on = replier?.isUser ? topical(member.id, replyTo.text) : null
      return on ?? fill(pick(member.id, 'reply'), replier?.name ?? '')
    }
    const author = getMember(post.authorId)
    const on = author?.isUser ? topical(member.id, post.text) : null
    return on ?? pick(member.id, 'react')
  },
}
