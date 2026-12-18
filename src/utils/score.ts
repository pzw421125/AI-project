// 牌局积分的纯计算逻辑（不依赖页面与存储，便于单独校验）

export type WinnerSide = 'landlord' | 'farmer'

export const DDZ_LANDLORD_WIN = 2
export const DDZ_FARMER_LOSE = -1
export const DDZ_FARMER_WIN = 1
export const DDZ_LANDLORD_LOSE = -2

/** 斗地主单局得分：地主赢 地主 +2 / 农民各 -1；农民赢 农民各 +1 / 地主 -2 */
export function buildDdzScores(
  playerIds: string[],
  landlordId: string,
  winnerSide: WinnerSide
): number[] {
  return playerIds.map((id) => {
    const isLandlord = id === landlordId
    if (winnerSide === 'landlord') {
      return isLandlord ? DDZ_LANDLORD_WIN : DDZ_FARMER_LOSE
    }
    return isLandlord ? DDZ_LANDLORD_LOSE : DDZ_FARMER_WIN
  })
}

interface ScoredRound {
  scores: number[]
}

/** 某位玩家在全部对局中的累计得分 */
export function sumScores(rounds: ScoredRound[], playerIndex: number): number {
  return rounds.reduce((total, round) => total + (round.scores[playerIndex] || 0), 0)
}

/** 正数带 + 号，其余原样输出 */
export function formatScoreValue(value: number): string {
  return value > 0 ? `+${value}` : `${value}`
}

/** 单人赢家：赢家 +(人数-1)×底分，其他人各 -底分（合计为 0） */
export function buildWinnerScores(playerIds: string[], winnerId: string, base: number): number[] {
  return playerIds.map((id) => (id === winnerId ? (playerIds.length - 1) * base : -base))
}

/** 两队对抗：按座位奇偶分队（第 1、3、5 位为 A 队），赢方各 +分，输方各 -分 */
export function buildTeamScores(playerIds: string[], winningTeam: 0 | 1, base: number): number[] {
  return playerIds.map((_, index) => (index % 2 === winningTeam ? base : -base))
}
