import { Memo, MemoFilter } from '@/types'

/** 设置了时间且已过时间、仍未完成的备忘视为已过期 */
export const isMemoExpired = (memo: Memo): boolean =>
  !memo.completed && !memo.archived && !!memo.remindAt && memo.remindAt < Date.now()

export const memoStatusLabel = (memo: Memo): string => {
  if (memo.archived) return '已归档'
  if (memo.completed) return '已完成'
  if (isMemoExpired(memo)) return '已过期'
  return '待办'
}

export const memoStatusVariant = (memo: Memo): 'active' | 'done' | 'archived' | 'expired' => {
  if (memo.archived) return 'archived'
  if (memo.completed) return 'done'
  if (isMemoExpired(memo)) return 'expired'
  return 'active'
}

export const parseTags = (input: string): string[] => {
  const seen: Record<string, boolean> = {}
  return input
    .split(/[,，、\s]+/)
    .map((item) => item.trim())
    .filter((item) => {
      if (!item || seen[item]) return false
      seen[item] = true
      return true
    })
    .slice(0, 8)
}

export const tagText = (tags: string[]): string => tags.join('，')

export const filterLabel = (filter: MemoFilter): string => {
  if (filter === 'active') return '待办'
  if (filter === 'done') return '已完成'
  if (filter === 'archived') return '已归档'
  return '全部'
}
