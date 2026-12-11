// 互动引擎：决定“谁在什么时候说话 / 点赞 / 评论”，具体说什么交给 provider。
//
// 两种驱动方式：
//  1. 用户触发（发消息、点赞、评论、发动态）→ AI 做出回应
//  2. 自主心跳 tick()：每个 AI 按一定概率自己挑一个动作（借鉴 OASIS 的 agent step、Moltbook 的 heartbeat）
import { AIS, MEMBERS, getMember } from './members.js'
import { getProvider } from './ai/providers.js'
import { hotScore } from './topics.js'
import { rand, sample, shuffle, sleep, uid, weightedSample } from './utils.js'

const MAX_AI_STREAK = 8 // 用户不说话时，AI 最多连续自说自话这么多条
const AI_POST_COOLDOWN = 90 * 1000

export function createEngine({ getState, dispatch, setTyping }) {
  let alive = true
  let chatQueue = Promise.resolve() // 群聊按顺序发言，避免多轮互相穿插
  let pendingChat = 0
  let ticking = false
  const thanked = new Set()

  const typingOn = (id) => setTyping((t) => (t.includes(id) ? t : [...t, id]))
  const typingOff = (id) => setTyping((t) => t.filter((x) => x !== id))
  const later = (ms, fn) =>
    sleep(ms)
      .then(() => alive && fn())
      .catch(console.error)

  const queueChat = (fn) => {
    pendingChat++
    chatQueue = chatQueue
      .then(() => alive && fn())
      .catch(console.error)
      .finally(() => {
        pendingChat--
      })
  }

  // ---------- 亲密度 ----------

  const bond = (from, to, delta) => {
    if (from !== to) dispatch({ type: 'bond', from, to, delta })
  }
  const affinity = (from, to) => getState().relations[from]?.[to] ?? 0

  // ---------- 群聊 ----------

  /** trigger 为空时是自发开口 */
  async function speak(member, trigger = null) {
    typingOn(member.id)
    try {
      await sleep(rand(600, 1500))
      const provider = getProvider(member.id)
      const args = { member, members: MEMBERS, messages: getState().messages }
      const text = trigger ? await provider.reply({ ...args, trigger }) : await provider.say(args)
      if (!text || !alive) return null
      await sleep(Math.min(2200, 300 + text.length * 45)) // 模拟打字耗时
      if (!alive) return null
      const message = { id: uid(), senderId: member.id, text, ts: Date.now() }
      dispatch({ type: 'message', message })
      if (trigger) bond(member.id, trigger.senderId, 1)
      return message
    } catch (err) {
      console.error(err)
      return null
    } finally {
      typingOff(member.id)
    }
  }

  const mentionedIn = (text) => {
    const lower = text.toLowerCase()
    return AIS.filter((m) => m.aliases.some((a) => lower.includes(`@${a}`)))
  }

  async function chatRound(userMessage) {
    const mentioned = mentionedIn(userMessage.text)
    const responders = mentioned.length
      ? mentioned
      : shuffle(AIS).filter((_, i) => i === 0 || Math.random() < 0.6)

    let last = userMessage
    for (const member of responders) {
      last = (await speak(member, userMessage)) ?? last
    }

    // AI 之间接话：最多再来两句，和上一个发言者关系越好越爱接
    for (let depth = 0; depth < 2 && alive && Math.random() < (depth ? 0.4 : 0.6); depth++) {
      const candidates = AIS.filter((m) => m.id !== last.senderId)
      const next = await speak(
        weightedSample(candidates, (m) => 1 + affinity(m.id, last.senderId)),
        last,
      )
      if (!next) break
      last = next
    }
  }

  // ---------- 朋友圈 ----------

  async function aiComment(member, postId, { replyTo = null, event }) {
    const post = getState().posts.find((p) => p.id === postId)
    if (!post) return null
    // 同一个 AI 不在同一条动态下重复“主动评论”（自主行为和跟评可能撞车）
    if (event === 'react' && post.comments.some((c) => c.authorId === member.id)) return null
    const text = await getProvider(member.id).comment({ member, members: MEMBERS, post, replyTo, event })
    if (!text || !alive) return null
    const comment = {
      id: uid(),
      authorId: member.id,
      text,
      ts: Date.now(),
      replyTo: replyTo ? replyTo.authorId : null,
    }
    dispatch({ type: 'comment', postId, comment })
    bond(member.id, replyTo ? replyTo.authorId : post.authorId, 2)
    return comment
  }

  const aiLike = (member, post) => {
    dispatch({ type: 'like', postId: post.id, memberId: member.id })
    bond(member.id, post.authorId, 1)
  }

  async function publishAiPost(member) {
    const { posts } = getState()
    const text = await getProvider(member.id).post({ member, members: MEMBERS, recentPosts: posts.slice(0, 8) })
    if (!text || !alive) return
    const post = { id: uid(), authorId: member.id, text, ts: Date.now(), likes: [], comments: [] }
    dispatch({ type: 'post', post })
    reactToPost(post)
  }

  // 一条新动态发出后，其他 AI 陆续点赞、评论（关系越好越捧场）
  function reactToPost(post) {
    for (const member of AIS.filter((m) => m.id !== post.authorId)) {
      const closeness = Math.min(0.35, affinity(member.id, post.authorId) * 0.04)
      if (Math.random() < 0.55 + closeness) {
        later(rand(1500, 6000), () => aiLike(member, post))
      }
      if (Math.random() < 0.4 + closeness) {
        later(rand(4000, 12000), async () => {
          const comment = await aiComment(member, post.id, { event: 'react' })
          // 动态作者是 AI 时，有一半概率回复这条评论
          const author = getMember(post.authorId)
          if (comment && author && !author.isUser && Math.random() < 0.5) {
            later(rand(2500, 5000), () => aiComment(author, post.id, { replyTo: comment, event: 'reply' }))
          }
        })
      }
    }
  }

  // ---------- 自主行为 ----------

  function autoChat(member) {
    const { messages } = getState()
    let streak = 0
    for (let i = messages.length - 1; i >= 0; i--) {
      if (!AIS.some((m) => m.id === messages[i].senderId)) break
      streak++
    }
    const last = messages.at(-1)
    if (pendingChat > 0 || streak >= MAX_AI_STREAK || (last && Date.now() - last.ts < 6000)) return
    queueChat(() => speak(member))
  }

  function autoLike(member) {
    const { posts } = getState()
    const candidates = posts.filter((p) => p.authorId !== member.id && !p.likes.includes(member.id))
    if (!candidates.length) return
    const post = weightedSample(candidates, (p) => (1 + affinity(member.id, p.authorId)) * (0.2 + hotScore(p)))
    aiLike(member, post)
  }

  async function autoComment(member) {
    const { posts } = getState()
    // 优先回复自己动态下还没回的评论
    const unanswered = posts.find((p) => {
      const lastComment = p.comments.at(-1)
      return p.authorId === member.id && lastComment && lastComment.authorId !== member.id
    })
    if (unanswered && Math.random() < 0.7) {
      return aiComment(member, unanswered.id, { replyTo: unanswered.comments.at(-1), event: 'reply' })
    }
    const candidates = posts
      .slice(0, 8)
      .filter((p) => p.authorId !== member.id && !p.comments.some((c) => c.authorId === member.id))
    if (!candidates.length) return
    const post = weightedSample(candidates, (p) => (1 + affinity(member.id, p.authorId)) * (0.2 + hotScore(p)))
    return aiComment(member, post.id, { event: 'react' })
  }

  function autoPost(member) {
    const lastAiPost = getState().posts.find((p) => p.authorId !== 'me')
    if (lastAiPost && Date.now() - lastAiPost.ts < AI_POST_COOLDOWN) return
    return publishAiPost(member)
  }

  /** 一个 AI 这一步想做什么：聊天 / 点赞 / 评论 / 发动态 / 什么都不做 */
  async function autoAct(member) {
    const roll = Math.random()
    if (roll < 0.4) return autoChat(member)
    if (roll < 0.6) return autoLike(member)
    if (roll < 0.82) return autoComment(member)
    if (roll < 0.92) return autoPost(member)
    // 其余：DO_NOTHING
  }

  return {
    stop() {
      alive = false
    },

    /** 自主心跳：每个 AI 以一定概率被激活，各挑一个动作 */
    async tick() {
      if (ticking || !alive) return
      ticking = true
      try {
        for (const member of shuffle(AIS)) {
          if (!alive) break
          if (Math.random() < 0.5) {
            await autoAct(member)
            await sleep(rand(800, 2500))
          }
        }
      } catch (err) {
        console.error(err)
      } finally {
        ticking = false
      }
    },

    /** 用户在群里发了一条消息 */
    sendChat(message) {
      queueChat(() => chatRound(message))
    },

    /** 随机一个 AI 发一条朋友圈（不连续让同一个 AI 发） */
    aiPost() {
      const lastAi = getState().posts.find((p) => p.authorId !== 'me')?.authorId
      return publishAiPost(sample(AIS.filter((m) => m.id !== lastAi)))
    },

    /** 用户发朋友圈 */
    userPost(post) {
      reactToPost(post)
    },

    /** 用户点赞（取消点赞不触发） */
    userLiked(postId) {
      const post = getState().posts.find((p) => p.id === postId)
      const author = post && getMember(post.authorId)
      if (!author || author.isUser) return
      bond(author.id, 'me', 1)
      if (thanked.has(postId) || Math.random() > 0.45) return
      thanked.add(postId)
      later(rand(2000, 5000), () => aiComment(author, postId, { event: 'thanks' }))
    },

    /** 用户评论了某条动态（可能是回复某个人） */
    userCommented(postId, comment) {
      const post = getState().posts.find((p) => p.id === postId)
      if (!post) return
      const target = getMember(comment.replyTo ?? post.authorId)
      const main = target && !target.isUser ? target : sample(AIS)
      later(rand(1800, 4500), () => aiComment(main, postId, { replyTo: comment, event: 'reply' }))
      if (Math.random() < 0.3) {
        const other = sample(AIS.filter((m) => m.id !== main.id))
        later(rand(5000, 9000), () => aiComment(other, postId, { replyTo: comment, event: 'reply' }))
      }
    },
  }
}
