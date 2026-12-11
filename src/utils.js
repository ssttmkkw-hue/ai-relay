export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36)

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

export const rand = (min, max) => min + Math.random() * (max - min)

export const sample = (arr) => arr[Math.floor(Math.random() * arr.length)]

/** 按权重随机抽一个 */
export function weightedSample(items, weightOf) {
  const weights = items.map(weightOf)
  let r = Math.random() * weights.reduce((a, b) => a + b, 0)
  for (let i = 0; i < items.length; i++) {
    r -= weights[i]
    if (r <= 0) return items[i]
  }
  return items[items.length - 1]
}

export const shuffle = (arr) => {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

const pad = (n) => String(n).padStart(2, '0')
const clock = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`

const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()

/** 聊天时间分隔条：今天 / 昨天 / 具体日期 */
export function formatChatTime(ts) {
  const d = new Date(ts)
  const days = Math.round((startOfDay(new Date()) - startOfDay(d)) / 86400000)
  if (days <= 0) return clock(d)
  if (days === 1) return `昨天 ${clock(d)}`
  return `${d.getMonth() + 1}月${d.getDate()}日 ${clock(d)}`
}

/** 朋友圈相对时间 */
export function formatRelative(ts) {
  const diff = Date.now() - ts
  const min = Math.floor(diff / 60000)
  if (min < 1) return '刚刚'
  if (min < 60) return `${min}分钟前`
  const hours = Math.floor(min / 60)
  if (hours < 24) return `${hours}小时前`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}天前`
  const d = new Date(ts)
  return `${d.getMonth() + 1}月${d.getDate()}日`
}
