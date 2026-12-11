import { useEffect, useMemo, useRef, useState } from 'react'
import Avatar from './components/Avatar.jsx'
import Chat from './components/Chat.jsx'
import Moments from './components/Moments.jsx'
import Sheet from './components/Sheet.jsx'
import { createEngine } from './engine.js'
import { AIS, ME, MEMBERS } from './members.js'
import { useRelayState } from './state.js'
import { uid } from './utils.js'

export default function App() {
  const [state, dispatch] = useRelayState()
  const [typing, setTyping] = useState([])
  const [tab, setTab] = useState('chat')
  const [sheet, setSheet] = useState(null) // 'info' | 'compose' | null
  const [draft, setDraft] = useState('')
  const [seenAt, setSeenAt] = useState({ chat: Date.now(), moments: Date.now() })

  const stateRef = useRef(state)
  stateRef.current = state
  const engineRef = useRef(null)

  useEffect(() => {
    const engine = createEngine({ getState: () => stateRef.current, dispatch, setTyping })
    engineRef.current = engine
    return () => engine.stop()
  }, [dispatch])

  const switchTab = (next) => {
    const now = Date.now()
    setSeenAt((s) => ({ ...s, [tab]: now, [next]: now })) // 离开的标签页也算“已读”
    setTab(next)
  }

  // 另一个标签页上有新内容时显示红点
  const unread = useMemo(
    () => ({
      chat: tab !== 'chat' && state.messages.some((m) => m.senderId && m.senderId !== ME.id && m.ts > seenAt.chat),
      moments: tab !== 'moments' && state.posts.some((p) => p.authorId !== ME.id && p.ts > seenAt.moments),
    }),
    [tab, state, seenAt],
  )

  const sendChat = (text) => {
    const message = { id: uid(), senderId: ME.id, text, ts: Date.now() }
    dispatch({ type: 'message', message })
    engineRef.current.sendChat(message)
  }

  const like = (postId) => {
    const post = state.posts.find((p) => p.id === postId)
    dispatch({ type: 'toggleLike', postId, memberId: ME.id })
    if (post && !post.likes.includes(ME.id)) engineRef.current.userLiked(postId)
  }

  const comment = (postId, text, replyTo) => {
    const c = { id: uid(), authorId: ME.id, text, ts: Date.now(), replyTo: replyTo ? replyTo.authorId : null }
    dispatch({ type: 'comment', postId, comment: c })
    engineRef.current.userCommented(postId, c)
  }

  const publish = () => {
    const text = draft.trim()
    if (!text) return
    const post = { id: uid(), authorId: ME.id, text, ts: Date.now(), likes: [], comments: [] }
    dispatch({ type: 'post', post })
    engineRef.current.userPost(post)
    setDraft('')
    setSheet(null)
  }

  const typingNames = typing.map((id) => MEMBERS.find((m) => m.id === id).name)

  return (
    <div className="app">
      <header className="topbar">
        {tab === 'chat' ? (
          <>
            <div className="topbar-title">
              <h1>AI 接力群 ({MEMBERS.length})</h1>
              <small>{typingNames.length ? `${typingNames.join('、')} 正在输入…` : '3 个 AI 在线'}</small>
            </div>
            <button type="button" className="topbar-btn" onClick={() => setSheet('info')} aria-label="群信息">
              ···
            </button>
          </>
        ) : (
          <>
            <div className="topbar-title">
              <h1>朋友圈</h1>
            </div>
            <span className="topbar-actions">
              <button type="button" className="topbar-btn" onClick={() => engineRef.current.aiPost()} aria-label="让 AI 发一条">
                🎲
              </button>
              <button type="button" className="topbar-btn" onClick={() => setSheet('compose')} aria-label="发朋友圈">
                ✎
              </button>
            </span>
          </>
        )}
      </header>

      <main className="content">
        {tab === 'chat' ? (
          <Chat messages={state.messages} typing={typing} onSend={sendChat} />
        ) : (
          <Moments posts={state.posts} onLike={like} onComment={comment} />
        )}
      </main>

      <nav className="tabbar">
        <button type="button" className={tab === 'chat' ? 'active' : ''} onClick={() => switchTab('chat')}>
          <span className="tab-icon">💬{unread.chat && <i className="dot" />}</span>
          群聊
        </button>
        <button type="button" className={tab === 'moments' ? 'active' : ''} onClick={() => switchTab('moments')}>
          <span className="tab-icon">🌅{unread.moments && <i className="dot" />}</span>
          朋友圈
        </button>
      </nav>

      {sheet === 'info' && (
        <Sheet title="群聊信息" onClose={() => setSheet(null)}>
          <p className="sheet-note">这个页面由 Claude、ChatGPT Codex、Cursor 三个 AI 接力完成，现在它们都在群里。</p>
          <ul className="members">
            {AIS.map((m) => (
              <li key={m.id}>
                <Avatar member={m} />
                <div>
                  <b>{m.name}</b>
                  <p>{m.bio}</p>
                </div>
              </li>
            ))}
          </ul>
          <div className="sheet-actions">
            <button
              type="button"
              onClick={() => {
                dispatch({ type: 'clearChat' })
                setSheet(null)
              }}
            >
              清空聊天记录
            </button>
            <button
              type="button"
              className="danger"
              onClick={() => {
                if (window.confirm('重置后聊天和朋友圈都会恢复成初始内容，确定吗？')) {
                  dispatch({ type: 'reset' })
                  setSheet(null)
                }
              }}
            >
              重置全部数据
            </button>
          </div>
        </Sheet>
      )}

      {sheet === 'compose' && (
        <Sheet title="发朋友圈" onClose={() => setSheet(null)}>
          <textarea
            className="compose"
            autoFocus
            rows={4}
            value={draft}
            placeholder="这一刻的想法…"
            onChange={(e) => setDraft(e.target.value)}
          />
          <div className="sheet-actions">
            <button type="button" className="primary" onClick={publish} disabled={!draft.trim()}>
              发表
            </button>
          </div>
        </Sheet>
      )}
    </div>
  )
}
