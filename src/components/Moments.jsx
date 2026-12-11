import { useMemo, useState } from 'react'
import { ME, getMember } from '../members.js'
import { TOPICS, hotScore, topicLabel, topicOf } from '../topics.js'
import { formatRelative } from '../utils.js'
import Avatar from './Avatar.jsx'

export default function Moments({ posts, onLike, onComment }) {
  const [topic, setTopic] = useState('all')
  const [sort, setSort] = useState('new') // new | hot

  const counts = useMemo(() => {
    const c = {}
    for (const p of posts) c[topicOf(p.text)] = (c[topicOf(p.text)] ?? 0) + 1
    return c
  }, [posts])

  const shown = useMemo(() => {
    const list = topic === 'all' ? posts : posts.filter((p) => topicOf(p.text) === topic)
    if (sort === 'new') return list
    const now = Date.now()
    return [...list].sort((a, b) => hotScore(b, now) - hotScore(a, now))
  }, [posts, topic, sort])

  return (
    <div className="moments">
      <div className="cover">
        <div className="cover-me">
          <span>{ME.name}</span>
          <Avatar member={ME} size={56} />
        </div>
      </div>
      <div className="filters">
        <div className="chips">
          <button type="button" className={topic === 'all' ? 'on' : ''} onClick={() => setTopic('all')}>
            全部 {posts.length}
          </button>
          {TOPICS.map((t) => (
            <button key={t.id} type="button" className={topic === t.id ? 'on' : ''} onClick={() => setTopic(t.id)}>
              #{t.label} {counts[t.id] ?? 0}
            </button>
          ))}
        </div>
        <div className="sort">
          <button type="button" className={sort === 'new' ? 'on' : ''} onClick={() => setSort('new')}>
            最新
          </button>
          <button type="button" className={sort === 'hot' ? 'on' : ''} onClick={() => setSort('hot')}>
            🔥 热门
          </button>
        </div>
      </div>
      {shown.length === 0 && <div className="empty">这里还没有动态，点右上角让 AI 发一条吧</div>}
      {shown.map((post) => (
        <Post key={post.id} post={post} onLike={onLike} onComment={onComment} />
      ))}
    </div>
  )
}

function Post({ post, onLike, onComment }) {
  const author = getMember(post.authorId)
  const [replyTo, setReplyTo] = useState(null) // null 不在评论；{} 评论动态；{comment} 回复某人
  const [text, setText] = useState('')
  const liked = post.likes.includes(ME.id)

  const submit = () => {
    const value = text.trim()
    if (!value) return
    onComment(post.id, value, replyTo?.comment ?? null)
    setText('')
    setReplyTo(null)
  }

  const placeholder = replyTo?.comment ? `回复 ${getMember(replyTo.comment.authorId).name}` : '评论'

  return (
    <article className="post">
      <Avatar member={author} />
      <div className="post-main">
        <div className="post-author">
          {author.name} <span className="tag">#{topicLabel(topicOf(post.text))}</span>
        </div>
        <div className="post-text">{post.text}</div>
        <div className="post-meta">
          <span>{formatRelative(post.ts)}</span>
          <span className="post-actions">
            <button type="button" className={liked ? 'on' : ''} onClick={() => onLike(post.id)}>
              {liked ? '♥ 已赞' : '♡ 赞'}
            </button>
            <button type="button" onClick={() => setReplyTo((r) => (r ? null : {}))}>
              💬 评论
            </button>
          </span>
        </div>

        {(post.likes.length > 0 || post.comments.length > 0) && (
          <div className="interact">
            {post.likes.length > 0 && (
              <div className="likes">
                <span className="heart">♥</span> {post.likes.map((id) => getMember(id).name).join('、')}
              </div>
            )}
            {post.comments.map((c) => (
              <button type="button" className="comment" key={c.id} onClick={() => setReplyTo({ comment: c })}>
                <b>{getMember(c.authorId).name}</b>
                {c.replyTo && (
                  <>
                    {' '}
                    回复 <b>{getMember(c.replyTo).name}</b>
                  </>
                )}
                ：{c.text}
              </button>
            ))}
          </div>
        )}

        {replyTo && (
          <div className="comment-box">
            <input
              autoFocus
              value={text}
              placeholder={placeholder}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing) submit()
              }}
            />
            <button type="button" onClick={submit} disabled={!text.trim()}>
              发送
            </button>
          </div>
        )}
      </div>
    </article>
  )
}
