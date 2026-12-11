import { useState } from 'react'
import { ME, getMember } from '../members.js'
import { formatRelative } from '../utils.js'
import Avatar from './Avatar.jsx'

export default function Moments({ posts, onLike, onComment }) {
  return (
    <div className="moments">
      <div className="cover">
        <div className="cover-me">
          <span>{ME.name}</span>
          <Avatar member={ME} size={56} />
        </div>
      </div>
      {posts.length === 0 && <div className="empty">还没有动态，点右上角让 AI 发一条吧</div>}
      {posts.map((post) => (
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
        <div className="post-author">{author.name}</div>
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
