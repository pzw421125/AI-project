import {
  CalcRecord,
  DdzWinnerSide,
  ImageItem,
  Memo,
  MemoFilter,
  MemoPayload,
  MemoStats,
  ScoreGameType,
  ScoreMode,
  ScoreRound,
  ScoreSession
} from '@/types'
import { MAX_IMAGE_COUNT } from '@/config/constants'
import { getDB, resetDB, withDelay } from './db'

const genId = (): string =>
  `memo_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

const genCalcId = (): string =>
  `calc_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

// 计算历史最多保留的条数
const CALC_HISTORY_LIMIT = 50
// 单条计算记录备注的字数上限
const CALC_NOTE_LIMIT = 50

const copyMemo = (memo: Memo): Memo => ({ ...memo, tags: [...memo.tags] })

const sortMemos = (list: Memo[]): Memo[] =>
  [...list].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1
    return b.updatedAt - a.updatedAt
  })

const matchKeyword = (memo: Memo, keyword: string): boolean => {
  const key = keyword.trim().toLowerCase()
  if (!key) return true
  return [memo.title, memo.content, memo.tags.join(' ')].join(' ').toLowerCase().indexOf(key) > -1
}

const matchFilter = (memo: Memo, filter: MemoFilter): boolean => {
  if (filter === 'archived') return memo.archived
  if (memo.archived) return false
  if (filter === 'active') return !memo.completed
  if (filter === 'done') return memo.completed
  return true
}

// ---------------- 备忘查询 ----------------

export async function fetchMemos(params?: {
  keyword?: string
  tag?: string
  filter?: MemoFilter
}): Promise<Memo[]> {
  return withDelay(() => {
    const { keyword, tag, filter = 'all' } = params || {}
    const list = getDB().memos.filter((memo) => {
      if (!matchFilter(memo, filter)) return false
      if (tag && tag !== '全部标签' && memo.tags.indexOf(tag) === -1) return false
      if (keyword && !matchKeyword(memo, keyword)) return false
      return true
    })
    return sortMemos(list).map(copyMemo)
  }, 100)
}

export async function fetchAllMemos(): Promise<Memo[]> {
  return withDelay(() => sortMemos(getDB().memos).map(copyMemo), 100)
}

export async function fetchMemoById(id: string): Promise<Memo | null> {
  return withDelay(() => {
    const memo = getDB().memos.find((item) => item.id === id)
    return memo ? copyMemo(memo) : null
  }, 80)
}

export async function fetchMemoStats(): Promise<MemoStats> {
  return withDelay(() => {
    const memos = getDB().memos
    return {
      total: memos.length,
      todo: memos.filter((memo) => !memo.archived && !memo.completed).length,
      done: memos.filter((memo) => !memo.archived && memo.completed).length
    }
  }, 80)
}

export async function fetchAllTags(): Promise<string[]> {
  return withDelay(() => {
    const seen: Record<string, boolean> = {}
    const tags: string[] = []
    getDB().memos.forEach((memo) => {
      memo.tags.forEach((tag) => {
        if (!seen[tag]) {
          seen[tag] = true
          tags.push(tag)
        }
      })
    })
    return tags
  }, 80)
}

// ---------------- 备忘编辑 ----------------

export async function createMemo(payload: MemoPayload): Promise<Memo> {
  return withDelay(() => {
    const db = getDB()
    if (!payload.title.trim()) throw new Error('请填写标题')
    const time = Date.now()
    const memo: Memo = {
      id: genId(),
      title: payload.title.trim(),
      content: payload.content.trim(),
      tags: payload.tags.slice(0, 8),
      pinned: payload.pinned,
      completed: false,
      archived: false,
      createdAt: time,
      updatedAt: time,
      remindAt: payload.remindAt || undefined
    }
    db.memos = [memo, ...db.memos]
    console.info('[Memo] 新建备忘', memo.title)
    return copyMemo(memo)
  }, 180)
}

export async function updateMemo(id: string, payload: MemoPayload): Promise<Memo> {
  return withDelay(() => {
    const db = getDB()
    const memo = db.memos.find((item) => item.id === id)
    if (!memo) throw new Error('备忘不存在')
    if (!payload.title.trim()) throw new Error('请填写标题')
    memo.title = payload.title.trim()
    memo.content = payload.content.trim()
    memo.tags = payload.tags.slice(0, 8)
    memo.pinned = payload.pinned
    memo.remindAt = payload.remindAt || undefined
    memo.updatedAt = Date.now()
    console.info('[Memo] 更新备忘', memo.title)
    return copyMemo(memo)
  }, 180)
}

export async function deleteMemo(id: string): Promise<void> {
  return withDelay(() => {
    const db = getDB()
    db.memos = db.memos.filter((item) => item.id !== id)
    console.info('[Memo] 删除备忘', id)
  }, 160)
}

// ---------------- 状态操作 ----------------

export async function toggleMemoCompleted(id: string): Promise<Memo> {
  return withDelay(() => {
    const memo = getDB().memos.find((item) => item.id === id)
    if (!memo) throw new Error('备忘不存在')
    memo.completed = !memo.completed
    memo.updatedAt = Date.now()
    return copyMemo(memo)
  }, 120)
}

export async function toggleMemoPinned(id: string): Promise<Memo> {
  return withDelay(() => {
    const memo = getDB().memos.find((item) => item.id === id)
    if (!memo) throw new Error('备忘不存在')
    memo.pinned = !memo.pinned
    return copyMemo(memo)
  }, 120)
}

export async function toggleMemoArchived(id: string): Promise<Memo> {
  return withDelay(() => {
    const memo = getDB().memos.find((item) => item.id === id)
    if (!memo) throw new Error('备忘不存在')
    memo.archived = !memo.archived
    memo.updatedAt = Date.now()
    return copyMemo(memo)
  }, 120)
}

export async function clearCompletedMemos(): Promise<number> {
  return withDelay(() => {
    const db = getDB()
    const before = db.memos.length
    db.memos = db.memos.filter((item) => item.archived || !item.completed)
    const removed = before - db.memos.length
    console.info('[Memo] 清空已完成', removed)
    return removed
  }, 200)
}

export async function resetDemoData(): Promise<void> {
  return withDelay(() => {
    resetDB()
  }, 200)
}

// ---------------- 计算器历史 ----------------

export async function fetchCalcHistory(): Promise<CalcRecord[]> {
  return withDelay(
    () => [...getDB().calcHistory].sort((a, b) => b.createdAt - a.createdAt).map((item) => ({ ...item })),
    80
  )
}

export async function addCalcRecord(expression: string, result: string): Promise<CalcRecord> {
  return withDelay(() => {
    const db = getDB()
    const record: CalcRecord = {
      id: genCalcId(),
      expression,
      result,
      createdAt: Date.now()
    }
    db.calcHistory = [record, ...db.calcHistory].slice(0, CALC_HISTORY_LIMIT)
    return { ...record }
  }, 100)
}

export async function deleteCalcRecord(id: string): Promise<void> {
  return withDelay(() => {
    const db = getDB()
    db.calcHistory = db.calcHistory.filter((item) => item.id !== id)
  }, 80)
}

export async function updateCalcRecordNote(id: string, note: string): Promise<CalcRecord> {
  return withDelay(() => {
    const record = getDB().calcHistory.find((item) => item.id === id)
    if (!record) throw new Error('计算记录不存在')
    record.note = note.trim().slice(0, CALC_NOTE_LIMIT)
    console.info('[Calc] 更新备注', record.expression)
    return { ...record }
  }, 120)
}

export async function clearCalcHistory(): Promise<number> {
  return withDelay(() => {
    const db = getDB()
    const removed = db.calcHistory.length
    db.calcHistory = []
    console.info('[Calc] 清空计算历史', removed)
    return removed
  }, 120)
}

// ---------------- 牌局积分 ----------------

const SCORE_PLAYER_MIN = 2
const SCORE_PLAYER_MAX = 6

const genScoreSessionId = (): string =>
  `score_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

const genScoreRoundId = (): string =>
  `round_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

const copyScoreSession = (session: ScoreSession): ScoreSession => ({
  ...session,
  players: session.players.map((player) => ({ ...player })),
  rounds: session.rounds.map((round) => ({ ...round, scores: [...round.scores] }))
})

const sortScoreSessions = (list: ScoreSession[]): ScoreSession[] =>
  [...list].sort((a, b) => {
    if (a.finished !== b.finished) return a.finished ? 1 : -1
    return b.updatedAt - a.updatedAt
  })

export async function fetchScoreSessions(): Promise<ScoreSession[]> {
  return withDelay(() => sortScoreSessions(getDB().scoreSessions).map(copyScoreSession), 100)
}

export async function fetchScoreSessionById(id: string): Promise<ScoreSession | null> {
  return withDelay(() => {
    const session = getDB().scoreSessions.find((item) => item.id === id)
    return session ? copyScoreSession(session) : null
  }, 80)
}

export async function createScoreSession(
  gameType: ScoreGameType,
  names: string[],
  options?: { customName?: string; mode?: ScoreMode; base?: number }
): Promise<ScoreSession> {
  return withDelay(() => {
    const cleanNames = names.map((name) => name.trim()).filter((name) => !!name)
    if (cleanNames.length !== names.length) throw new Error('请填写所有玩家姓名')
    if (cleanNames.length < SCORE_PLAYER_MIN) throw new Error('至少需要 2 位玩家')
    if (cleanNames.length > SCORE_PLAYER_MAX) throw new Error('最多支持 6 位玩家')
    if (gameType === 'ddz' && cleanNames.length !== 3) throw new Error('斗地主需要 3 位玩家')
    const unique = new Set(cleanNames)
    if (unique.size !== cleanNames.length) throw new Error('玩家姓名不能重复')

    const mode: ScoreMode = options && options.mode === 'team' ? 'team' : 'single'
    if (gameType === 'custom' && mode === 'team' && cleanNames.length % 2 !== 0) {
      throw new Error('两队模式需要偶数位玩家')
    }
    const base =
      options && typeof options.base === 'number' && isFinite(options.base) && options.base > 0
        ? Math.round(options.base)
        : 1

    const now = Date.now()
    const session: ScoreSession = {
      id: genScoreSessionId(),
      gameType,
      players: cleanNames.map((name, index) => ({
        id: `player_${index + 1}_${now.toString(36)}`,
        name
      })),
      rounds: [],
      finished: false,
      createdAt: now,
      updatedAt: now,
      customName:
        gameType === 'custom' ? ((options && options.customName) || '其他棋牌') : undefined,
      config: gameType === 'custom' ? { mode, base } : undefined
    }
    getDB().scoreSessions = [session, ...getDB().scoreSessions]
    console.info('[Score] 新建牌局', gameType, cleanNames.join('/'))
    return copyScoreSession(session)
  }, 160)
}

export async function addScoreRound(
  sessionId: string,
  input: {
    scores: number[]
    summary: string
    landlordId?: string
    winnerSide?: DdzWinnerSide
  }
): Promise<ScoreRound> {
  return withDelay(() => {
    const session = getDB().scoreSessions.find((item) => item.id === sessionId)
    if (!session) throw new Error('游戏不存在')
    if (session.finished) throw new Error('游戏已结束')
    if (input.scores.length !== session.players.length) throw new Error('得分数据不完整')
    const round: ScoreRound = {
      id: genScoreRoundId(),
      createdAt: Date.now(),
      scores: input.scores.map((score) => Math.round(score)),
      summary: input.summary,
      landlordId: input.landlordId,
      winnerSide: input.winnerSide
    }
    session.rounds = [round, ...session.rounds]
    session.updatedAt = round.createdAt
    return { ...round, scores: [...round.scores] }
  }, 140)
}

export async function deleteScoreRound(sessionId: string, roundId: string): Promise<void> {
  return withDelay(() => {
    const session = getDB().scoreSessions.find((item) => item.id === sessionId)
    if (!session) throw new Error('游戏不存在')
    session.rounds = session.rounds.filter((round) => round.id !== roundId)
    session.updatedAt = Date.now()
  }, 120)
}

export async function finishScoreSession(id: string): Promise<void> {
  return withDelay(() => {
    const session = getDB().scoreSessions.find((item) => item.id === id)
    if (!session) throw new Error('游戏不存在')
    session.finished = true
    session.finishedAt = Date.now()
    session.updatedAt = session.finishedAt
    console.info('[Score] 结束牌局', id)
  }, 120)
}

export async function deleteScoreSession(id: string): Promise<void> {
  return withDelay(() => {
    const db = getDB()
    db.scoreSessions = db.scoreSessions.filter((item) => item.id !== id)
    console.info('[Score] 删除牌局', id)
  }, 140)
}

// ---------------- 图片夹 ----------------

export async function fetchImages(): Promise<ImageItem[]> {
  return withDelay(() => getDB().images.map((item) => ({ ...item })), 80)
}

export async function addImages(items: ImageItem[]): Promise<ImageItem[]> {
  return withDelay(() => {
    const db = getDB()
    const exists = new Set(db.images.map((item) => item.id))
    const incoming = items.filter((item) => !exists.has(item.id))
    db.images = [...db.images, ...incoming].slice(0, MAX_IMAGE_COUNT)
    return db.images.map((item) => ({ ...item }))
  }, 120)
}

export async function deleteImage(id: string): Promise<void> {
  return withDelay(() => {
    const db = getDB()
    db.images = db.images.filter((item) => item.id !== id)
  }, 100)
}
