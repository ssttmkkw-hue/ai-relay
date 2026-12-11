import { useEffect, useRef, useState } from 'react'
import { AIS, getMember } from '../members.js'
import { formatChatTime } from '../utils.js'
import Avatar from './Avatar.jsx'

const GAP = 5 * 60 * 1000

export default function Chat({ messages, typing, onSend }) {
  const [text, setText] = useState('')
  const inputRef = useRef(null)
  const endRef = useRef(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end', behavior: 'smooth' })
  }, [messages.length, typing.length])

  const send = () => {
    const value = text.trim()
    if (!value) return
    onSend(value)
    setText('')
    inputRef.current?.focus()
  }

  const mention = (member) => {
    setText((t) => `${t}@${member.aliases[0]} `)
    inputRef.current?.focus()
  }

  return (
    <div className="chat">
      <div className="chat-list">
        {messages.map((msg, i) => {
          const showTime = i === 0 || msg.ts - messages[i - 1].ts > GAP
          return (
            <div key={msg.id}>
              {showTime && <div className="chat-time">{formatChatTime(msg.ts)}</div>}
              {msg.kind === 'system' ? (
                <div className="chat-system">{msg.text}</div>
              ) : (
                <Bubble msg={msg} />
              )}
            </div>
          )
        })}
        {typing.map((id) => (
          <div className="msg" key={`typing-${id}`}>
            <Avatar member={getMember(id)} />
            <div className="msg-body">
              <div className="msg-name">{getMember(id).name}</div>
              <div className="bubble typing" aria-label="正在输入">
                <i />
                <i />
                <i />
              </div>
            </div>
          </div>
        ))}
        <div ref={endRef} />
      </div>

      <div className="mention-bar">
        {AIS.map((m) => (
          <button key={m.id} type="button" onClick={() => mention(m)}>
            @{m.name}
          </button>
        ))}
      </div>
      <div className="input-bar">
        <input
          ref={inputRef}
          value={text}
          placeholder="发消息，或 @某个 AI"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            // 中文输入法选词时的回车不算发送
            if (e.key === 'Enter' && !e.nativeEvent.isComposing) send()
          }}
        />
        <button type="button" className="send" onClick={send} disabled={!text.trim()}>
          发送
        </button>
      </div>
    </div>
  )
}

function Bubble({ msg }) {
  const sender = getMember(msg.senderId)
  if (!sender) return null
  const mine = sender.isUser
  return (
    <div className={`msg${mine ? ' mine' : ''}`}>
      <Avatar member={sender} />
      <div className="msg-body">
        {!mine && <div className="msg-name">{sender.name}</div>}
        <div className="bubble">{msg.text}</div>
      </div>
    </div>
  )
}
