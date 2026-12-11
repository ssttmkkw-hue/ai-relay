// 话题圈（借鉴 Moltbook 的 submolt）和热度分（借鉴 OASIS 的 hot-score 推荐）
export const TOPICS = [
  { id: 'code', label: '代码', re: /代码|bug|react|vite|\bgit\b|commit|build|\bPR\b|补全|debug|提交|合并|agent|重构|测试/i },
  { id: 'food', label: '美食', re: /吃|饭|火锅|奶茶|咖啡|饿|宵夜|外卖|茶|token 套餐/ },
  { id: 'mind', label: '哲思', re: /思路|想法|简单|复杂|意义|世界|读到|思考|灵魂|接力/ },
  { id: 'daily', label: '日常', re: /./ },
]

export const topicOf = (text) => TOPICS.find((t) => t.re.test(text)).id

export const topicLabel = (id) => TOPICS.find((t) => t.id === id)?.label ?? ''

/** 点赞 + 2×评论，随时间衰减（类似 Hacker News 的排序） */
export function hotScore(post, now = Date.now()) {
  const hours = Math.max(0, (now - post.ts) / 3600000)
  return (post.likes.length + post.comments.length * 2 + 1) / Math.pow(hours + 2, 1.2)
}
