import { CalcRecord, Memo, ScoreConfig, ScorePlayer, ScoreRound, ScoreSession } from '@/types'
import { getDB, saveDB } from './db'

const BACKUP_APP = 'personal-memo'
const BACKUP_VERSION = 2
const CALC_HISTORY_LIMIT = 50

export type RestoreMode = 'replace' | 'merge'

export interface BackupPayload {
  app: string
  version: number
  exportedAt: number
  memos: Memo[]
  calcHistory: CalcRecord[]
  scoreSessions: ScoreSession[]
}

export interface RestoreResult {
  memos: number
  calcHistory: number
  scoreSessions: number
}

const asString = (value: unknown, fallback = ''): string =>
  typeof value === 'string' ? value : fallback

const asTimestamp = (value: unknown, fallback: number): number =>
  typeof value === 'number' && isFinite(value) ? value : fallback

const asBoolean = (value: unknown): boolean => value === true

const normalizeMemo = (raw: unknown): Memo | null => {
  if (!raw || typeof raw !== 'object') return null
  const item = raw as Partial<Memo>
  if (typeof item.id !== 'string' || typeof item.title !== 'string') return null
  const now = Date.now()
  return {
    id: item.id,
    title: item.title,
    content: asString(item.content),
    tags: Array.isArray(item.tags) ? item.tags.filter((tag): tag is string => typeof tag === 'string') : [],
    pinned: asBoolean(item.pinned),
    completed: asBoolean(item.completed),
    archived: asBoolean(item.archived),
    createdAt: asTimestamp(item.createdAt, now),
    updatedAt: asTimestamp(item.updatedAt, asTimestamp(item.createdAt, now))
  }
}

const normalizeCalcRecord = (raw: unknown): CalcRecord | null => {
  if (!raw || typeof raw !== 'object') return null
  const item = raw as Partial<CalcRecord>
  if (typeof item.id !== 'string') return null
  return {
    id: item.id,
    expression: asString(item.expression),
    result: asString(item.result),
    note: asString(item.note),
    createdAt: asTimestamp(item.createdAt, Date.now())
  }
}

const normalizeScorePlayer = (raw: unknown): ScorePlayer | null => {
  if (!raw || typeof raw !== 'object') return null
  const item = raw as Partial<ScorePlayer>
  if (typeof item.id !== 'string' || typeof item.name !== 'string' || !item.name.trim()) return null
  return { id: item.id, name: item.name }
}

const normalizeScoreRound = (raw: unknown, playerCount: number): ScoreRound | null => {
  if (!raw || typeof raw !== 'object') return null
  const item = raw as Partial<ScoreRound>
  if (typeof item.id !== 'string' || !Array.isArray(item.scores)) return null
  const scores = Array.from({ length: playerCount }).map((_, index) => {
    const value = item.scores ? item.scores[index] : 0
    return typeof value === 'number' && isFinite(value) ? value : 0
  })
  return {
    id: item.id,
    createdAt: asTimestamp(item.createdAt, Date.now()),
    scores,
    summary: asString(item.summary),
    landlordId: typeof item.landlordId === 'string' ? item.landlordId : undefined,
    winnerSide:
      item.winnerSide === 'landlord' || item.winnerSide === 'farmer' ? item.winnerSide : undefined
  }
}

const normalizeScoreConfig = (raw: unknown): ScoreConfig | undefined => {
  if (!raw || typeof raw !== 'object') return undefined
  const item = raw as Partial<ScoreConfig>
  if (item.mode !== 'single' && item.mode !== 'team') return undefined
  return {
    mode: item.mode,
    base:
      typeof item.base === 'number' && isFinite(item.base) && item.base > 0
        ? Math.round(item.base)
        : 1
  }
}

const normalizeScoreSession = (raw: unknown): ScoreSession | null => {
  if (!raw || typeof raw !== 'object') return null
  const item = raw as Partial<ScoreSession>
  if (typeof item.id !== 'string') return null
  if (item.gameType !== 'ddz' && item.gameType !== 'mahjong') return null
  const players = Array.isArray(item.players)
    ? item.players.map(normalizeScorePlayer).filter((player): player is ScorePlayer => !!player)
    : []
  if (players.length < 2) return null
  const rounds = Array.isArray(item.rounds)
    ? item.rounds
        .map((round) => normalizeScoreRound(round, players.length))
        .filter((round): round is ScoreRound => !!round)
    : []
  return {
    id: item.id,
    gameType: item.gameType,
    players,
    rounds,
    finished: asBoolean(item.finished),
    createdAt: asTimestamp(item.createdAt, Date.now()),
    updatedAt: asTimestamp(item.updatedAt, Date.now()),
    finishedAt: typeof item.finishedAt === 'number' ? item.finishedAt : undefined,
    customName: asString(item.customName) || undefined,
    config: normalizeScoreConfig(item.config)
  }
}

/** 导出为明文备份文本（调用方负责提示用户妥善保管） */
export function createBackupText(): string {
  const db = getDB()
  const payload: BackupPayload = {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: Date.now(),
    memos: db.memos.map((memo) => ({ ...memo, tags: [...memo.tags] })),
    calcHistory: db.calcHistory.map((item) => ({ ...item })),
    scoreSessions: db.scoreSessions.map((session) => ({
      ...session,
      players: session.players.map((player) => ({ ...player })),
      rounds: session.rounds.map((round) => ({ ...round, scores: [...round.scores] }))
    }))
  }
  return JSON.stringify(payload)
}

/** 解析并校验备份文本 */
export function parseBackupText(text: string): BackupPayload {
  const trimmed = (text || '').trim()
  if (!trimmed) throw new Error('剪贴板为空，请先复制备份内容')
  let raw: unknown
  try {
    raw = JSON.parse(trimmed)
  } catch (error) {
    throw new Error('剪贴板内容不是有效的备份 JSON')
  }
  if (!raw || typeof raw !== 'object') throw new Error('备份格式不正确')
  const source = raw as Partial<BackupPayload> & {
    memos?: unknown
    calcHistory?: unknown
    scoreSessions?: unknown
  }
  if (source.app && source.app !== BACKUP_APP) throw new Error('这不是个人备忘的备份文件')
  if (!Array.isArray(source.memos)) throw new Error('备份中缺少备忘数据')

  const memos = source.memos.map(normalizeMemo).filter((item): item is Memo => !!item)
  const calcHistory = Array.isArray(source.calcHistory)
    ? source.calcHistory.map(normalizeCalcRecord).filter((item): item is CalcRecord => !!item)
    : []
  const scoreSessions = Array.isArray(source.scoreSessions)
    ? source.scoreSessions
        .map(normalizeScoreSession)
        .filter((item): item is ScoreSession => !!item)
    : []

  if (source.memos.length > 0 && memos.length === 0) {
    throw new Error('备份中的备忘数据无法识别')
  }

  return {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: asTimestamp(source.exportedAt, Date.now()),
    memos,
    calcHistory,
    scoreSessions
  }
}

/** 将备份写入本地；merge 时按 id 合并，保留更新时间较新的备忘 */
export function applyBackup(payload: BackupPayload, mode: RestoreMode): RestoreResult {
  const db = getDB()

  if (mode === 'replace') {
    db.memos = payload.memos
    db.calcHistory = payload.calcHistory.slice(0, CALC_HISTORY_LIMIT)
    db.scoreSessions = payload.scoreSessions
  } else {
    const memoMap = new Map(db.memos.map((memo) => [memo.id, memo]))
    payload.memos.forEach((incoming) => {
      const current = memoMap.get(incoming.id)
      if (!current || incoming.updatedAt > current.updatedAt) {
        memoMap.set(incoming.id, incoming)
      }
    })
    db.memos = Array.from(memoMap.values())

    const calcMap = new Map(db.calcHistory.map((item) => [item.id, item]))
    payload.calcHistory.forEach((incoming) => {
      if (!calcMap.has(incoming.id)) calcMap.set(incoming.id, incoming)
    })
    db.calcHistory = Array.from(calcMap.values())
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, CALC_HISTORY_LIMIT)

    const sessionMap = new Map(db.scoreSessions.map((session) => [session.id, session]))
    payload.scoreSessions.forEach((incoming) => {
      const current = sessionMap.get(incoming.id)
      if (!current || incoming.updatedAt > current.updatedAt) {
        sessionMap.set(incoming.id, incoming)
      }
    })
    db.scoreSessions = Array.from(sessionMap.values()).sort((a, b) => b.updatedAt - a.updatedAt)
  }

  saveDB()
  return {
    memos: db.memos.length,
    calcHistory: db.calcHistory.length,
    scoreSessions: db.scoreSessions.length
  }
}
