// 个人备忘 - 全局类型定义

export interface Memo {
  id: string
  title: string
  content: string
  tags: string[]
  pinned: boolean
  completed: boolean
  archived: boolean
  createdAt: number
  updatedAt: number
  /** 备忘时间（时间戳），为空表示不设置日期 */
  remindAt?: number
}

export interface MemoPayload {
  title: string
  content: string
  tags: string[]
  pinned: boolean
  /** 备忘时间（时间戳），为空表示不设置日期 */
  remindAt?: number
}

export type MemoFilter = 'all' | 'active' | 'done' | 'archived'

export interface MemoStats {
  total: number
  todo: number
  done: number
}

// 计算器历史记录
export interface CalcRecord {
  id: string
  expression: string
  result: string
  /** 备注，最多 50 字 */
  note?: string
  createdAt: number
}

// ---------------- 牌局积分 ----------------

export type ScoreGameType = 'ddz' | 'mahjong' | 'custom'

export type DdzWinnerSide = 'landlord' | 'farmer'

/** 其他棋牌玩法：单人赢家 / 两队对抗 */
export type ScoreMode = 'single' | 'team'

export interface ScoreConfig {
  mode: ScoreMode
  /** 底分：单人模式为赢家每人的倍数基数，两队模式为默认升级数 */
  base: number
}

export interface ScorePlayer {
  id: string
  name: string
}

export interface ScoreRound {
  id: string
  createdAt: number
  /** 本局每人得分，顺序与 players 一致 */
  scores: number[]
  /** 展示用摘要，如「地主：张三 · 地主赢」 */
  summary: string
  /** 斗地主：本局地主 id */
  landlordId?: string
  /** 斗地主：本局赢的一方 */
  winnerSide?: DdzWinnerSide
}

export interface ScoreSession {
  id: string
  gameType: ScoreGameType
  players: ScorePlayer[]
  /** 最新一局排在最前 */
  rounds: ScoreRound[]
  finished: boolean
  createdAt: number
  updatedAt: number
  finishedAt?: number
  /** 其他棋牌玩法的名称，如「掼蛋」「跑得快」 */
  customName?: string
  /** 其他棋牌玩法的计分配置 */
  config?: ScoreConfig
}

// 图片夹（全局，最多 9 张，仅存本机文件系统）
export interface ImageItem {
  id: string
  /** 小程序本地文件路径 */
  path: string
  createdAt: number
}

export interface DB {
  version: number
  memos: Memo[]
  calcHistory: CalcRecord[]
  scoreSessions: ScoreSession[]
  images: ImageItem[]
}
