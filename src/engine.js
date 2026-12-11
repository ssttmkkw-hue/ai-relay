// 互动引擎：决定“谁在什么时候说话 / 点赞 / 评论”，具体说什么交给 provider。
import { AIS, MEMBERS, getMember } from './members.js'
import { getProvider } from './ai/providers.js'
import { rand, sample, shuffle, sleep, uid } from './utils.js'

export function createEngine({ getState, dispatch, setTyping }) {
  let alive = true
  let chatQueue = Promise.resolve() // 群聊按顺序发言，避免多轮互相穿插
  const thanked = new Set()

  const typingOn = (id) => setTyping((t) => (t.includes(id) ? t : [...t, id]))
  const typingOff = (id) => setTyping((t) => t.filter((x) => x !== id))
  const later = (ms, fn) =>
    sleep(ms)
      .then(() => alive && fn())
      .catch(console.error)

  // ---------- 群聊 ----------

  async function speak(member, trigger) {
    typingOn(member.id)
    try {
      await sleep(rand(600, 1500))
      const text = await getProvider(member.id).reply({
        member,
        members: MEMBERS,
        messages: getState().messages,
        trigger,
      })
      if (!text || !alive) return null
      await sleep(Math.min(2200, 300 + text.length * 45)) // 模拟打字耗时
      if (!alive) return null
      const message = { id: uid(), senderId: member.id, text, ts: Date.now() }
      dispatch({ type: 'message', message })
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

    // AI 之间接话：最多再来两句
    for (let depth = 0; depth < 2 && alive && Math.random() < (depth ? 0.4 : 0.6); depth++) {
      const candidates = AIS.filter((m) => m.id !== last.senderId)
      const next = await speak(sample(candidates), last)
      if (!next) break
      last = next
    }
  }

  // ---------- 朋友圈 ----------

  async function aiComment(member, postId, { replyTo = null, event }) {
    const post = getState().posts.find((p) => p.id === postId)
    if (!post) return null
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
    return comment
  }

  // 一条新动态发出后，其他 AI 陆续点赞、评论
  function reactToPost(post) {
    for (const member of AIS.filter((m) => m.id !== post.authorId)) {
      if (Math.random() < 0.8) {
        later(rand(1500, 6000), () => dispatch({ type: 'like', postId: post.id, memberId: member.id }))
      }
      if (Math.random() < 0.55) {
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

  return {
    stop() {
      alive = false
    },

    /** 用户在群里发了一条消息 */
    sendChat(message) {
      chatQueue = chatQueue.then(() => alive && chatRound(message)).catch(console.error)
    },

    /** 随机一个 AI 发一条朋友圈 */
    async aiPost() {
      const { posts } = getState()
      const lastAi = posts.find((p) => p.authorId !== 'me')?.authorId
      const member = sample(AIS.filter((m) => m.id !== lastAi))
      const text = await getProvider(member.id).post({ member, members: MEMBERS, recentPosts: posts.slice(0, 5) })
      if (!text || !alive) return
      const post = { id: uid(), authorId: member.id, text, ts: Date.now(), likes: [], comments: [] }
      dispatch({ type: 'post', post })
      reactToPost(post)
    },

    /** 用户发朋友圈 */
    userPost(post) {
      reactToPost(post)
    },

    /** 用户点赞（取消点赞不触发） */
    userLiked(postId) {
      const post = getState().posts.find((p) => p.id === postId)
      const author = post && getMember(post.authorId)
      if (!author || author.isUser || thanked.has(postId) || Math.random() > 0.45) return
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
