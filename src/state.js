import { useEffect, useReducer } from 'react'
import { seedMessages, seedPosts } from './seed.js'
import { uid } from './utils.js'

const KEY = 'ai-relay:v1'

const initial = () => ({ messages: seedMessages(), posts: seedPosts(), relations: {} })

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY))
    if (saved && Array.isArray(saved.messages) && Array.isArray(saved.posts)) return { relations: {}, ...saved }
  } catch {
    // 没有存档或存档损坏，用默认数据
  }
  return initial()
}

const updatePost = (state, postId, fn) => ({
  ...state,
  posts: state.posts.map((p) => (p.id === postId ? fn(p) : p)),
})

function reducer(state, action) {
  switch (action.type) {
    case 'message':
      return { ...state, messages: [...state.messages, action.message].slice(-300) }
    case 'post':
      return { ...state, posts: [action.post, ...state.posts].slice(0, 100) }
    case 'like':
      // 已点过赞就不重复添加
      return updatePost(state, action.postId, (p) =>
        p.likes.includes(action.memberId) ? p : { ...p, likes: [...p.likes, action.memberId] },
      )
    case 'toggleLike':
      return updatePost(state, action.postId, (p) => ({
        ...p,
        likes: p.likes.includes(action.memberId)
          ? p.likes.filter((id) => id !== action.memberId)
          : [...p.likes, action.memberId],
      }))
    case 'comment':
      return updatePost(state, action.postId, (p) => ({ ...p, comments: [...p.comments, action.comment] }))
    case 'bond': {
      // 亲密度：from 对 to 的好感，互动一次涨一点
      const row = state.relations[action.from] ?? {}
      const next = { ...row, [action.to]: (row[action.to] ?? 0) + action.delta }
      return { ...state, relations: { ...state.relations, [action.from]: next } }
    }
    case 'clearChat':
      return {
        ...state,
        messages: [{ id: uid(), kind: 'system', text: '聊天记录已清空', ts: Date.now() }],
      }
    case 'reset':
      return initial()
    default:
      return state
  }
}

export function useRelayState() {
  const [state, dispatch] = useReducer(reducer, null, load)
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state))
    } catch {
      // 存储不可用（隐私模式等）时忽略
    }
  }, [state])
  return [state, dispatch]
}
