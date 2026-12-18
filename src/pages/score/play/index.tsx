import React, { useState } from 'react'
import { View, Text } from '@tarojs/components'
import Taro, { useDidShow, useRouter } from '@tarojs/taro'
import {
  addScoreRound,
  deleteScoreRound,
  deleteScoreSession,
  fetchScoreSessionById,
  finishScoreSession
} from '@/services/api'
import { isEncryptionEnabled, isUnlocked } from '@/services/db'
import { DdzWinnerSide, ScoreSession } from '@/types'
import { buildDdzScores, buildTeamScores, buildWinnerScores, formatScoreValue, sumScores } from '@/utils/score'
import { formatRelative } from '@/utils/format'
import classnames from 'classnames'
import styles from './index.module.scss'

const gameLabel = (session: ScoreSession): string => {
  if (session.gameType === 'ddz') return '斗地主'
  if (session.gameType === 'mahjong') return '麻将'
  return session.customName || '其他棋牌'
}

export default function ScorePlayPage() {
  const router = useRouter()
  const sessionId = router.params.id || ''

  const [session, setSession] = useState<ScoreSession | null>(null)
  const [loading, setLoading] = useState(true)
  const [landlordId, setLandlordId] = useState('')
  const [winnerSide, setWinnerSide] = useState<DdzWinnerSide>('landlord')
  const [draftScores, setDraftScores] = useState<Record<string, number>>({})
  const [roundSaving, setRoundSaving] = useState(false)
  const [winnerId, setWinnerId] = useState('')
  const [teamSide, setTeamSide] = useState<0 | 1>(0)
  const [roundBase, setRoundBase] = useState(0)

  const load = async () => {
    if (isEncryptionEnabled() && !isUnlocked()) {
      Taro.reLaunch({ url: '/pages/unlock/index' })
      return
    }
    try {
      const data = await fetchScoreSessionById(sessionId)
      if (!data) {
        Taro.showToast({ title: '游戏不存在', icon: 'none' })
        setTimeout(() => Taro.navigateBack(), 500)
        return
      }
      setSession(data)
      setLandlordId((prev) => prev || (data.players[0] ? data.players[0].id : ''))
      setWinnerId((prev) => prev || (data.players[0] ? data.players[0].id : ''))
      setRoundBase((prev) => prev || (data.config ? data.config.base : 1))
      setDraftScores((prev) => {
        const next: Record<string, number> = {}
        data.players.forEach((player) => {
          next[player.id] = prev[player.id] || 0
        })
        return next
      })
    } catch (error) {
      console.error('[Score] 加载牌局失败', error)
      Taro.showToast({ title: '加载失败，请重试', icon: 'none' })
    } finally {
      setLoading(false)
    }
  }

  useDidShow(() => {
    load()
  })

  const changeDraft = (playerId: string, delta: number) => {
    if (!session || session.finished) return
    setDraftScores((prev) => ({ ...prev, [playerId]: (prev[playerId] || 0) + delta }))
  }

  const commitRound = async (
    scores: number[],
    summary: string,
    landlord?: string,
    winner?: DdzWinnerSide
  ) => {
    if (!session) return
    setRoundSaving(true)
    try {
      await addScoreRound(session.id, {
        scores,
        summary,
        landlordId: landlord,
        winnerSide: winner
      })
      setDraftScores(() => {
        const next: Record<string, number> = {}
        session.players.forEach((player) => {
          next[player.id] = 0
        })
        return next
      })
      await load()
      Taro.showToast({ title: '已记下这一局', icon: 'success' })
    } catch (error) {
      console.error('[Score] 记分失败', error)
      Taro.showToast({ title: (error as Error).message || '记分失败，请重试', icon: 'none' })
    } finally {
      setRoundSaving(false)
    }
  }

  const handleAddRound = () => {
    if (!session || session.finished || roundSaving) return
    if (session.gameType === 'ddz') {
      if (!landlordId) {
        Taro.showToast({ title: '请选择本局地主', icon: 'none' })
        return
      }
      const landlord = session.players.find((player) => player.id === landlordId)
      const scores = buildDdzScores(
        session.players.map((player) => player.id),
        landlordId,
        winnerSide
      )
      const summary = `地主：${landlord ? landlord.name : ''} · ${
        winnerSide === 'landlord' ? '地主赢' : '农民赢'
      }`
      commitRound(scores, summary, landlordId, winnerSide)
      return
    }

    if (session.gameType === 'mahjong') {
      const sum = session.players.reduce((total, player) => total + (draftScores[player.id] || 0), 0)
      if (sum !== 0) {
        Taro.showToast({ title: '每人得分合计需为 0', icon: 'none' })
        return
      }
      const hasScore = session.players.some((player) => (draftScores[player.id] || 0) !== 0)
      if (!hasScore) {
        Taro.showToast({ title: '请先给玩家记分', icon: 'none' })
        return
      }
      const scores = session.players.map((player) => draftScores[player.id] || 0)
      const summary = session.players
        .map((player) => `${player.name} ${formatScoreValue(draftScores[player.id] || 0)}`)
        .join(' · ')
      commitRound(scores, summary)
      return
    }

    const config = session.config || { mode: 'single' as const, base: 1 }
    if (config.mode === 'team') {
      const level = roundBase || config.base
      const teamNames = session.players
        .filter((_, index) => index % 2 === teamSide)
        .map((player) => player.name)
      const scores = buildTeamScores(
        session.players.map((player) => player.id),
        teamSide,
        level
      )
      const summary = `队伍 ${teamSide === 0 ? 'A' : 'B'} 赢（${teamNames.join(
        '、'
      )}）· 升 ${level} 级`
      commitRound(scores, summary)
      return
    }

    if (!winnerId) {
      Taro.showToast({ title: '请选择本局赢家', icon: 'none' })
      return
    }
    const winner = session.players.find((player) => player.id === winnerId)
    const scores = buildWinnerScores(
      session.players.map((player) => player.id),
      winnerId,
      config.base
    )
    commitRound(scores, `赢家：${winner ? winner.name : ''}`)
  }

  const handleDeleteRound = async (roundId: string) => {
    if (!session) return
    const res = await Taro.showModal({
      title: '删除这一局',
      content: '删除后本局得分会从总分中扣除，无法恢复。确定删除吗？',
      confirmText: '删除',
      confirmColor: '#f04438'
    })
    if (!res.confirm) return
    try {
      await deleteScoreRound(session.id, roundId)
      await load()
      Taro.showToast({ title: '已删除这一局', icon: 'none' })
    } catch (error) {
      console.error('[Score] 删除对局失败', error)
      Taro.showToast({ title: '删除失败，请重试', icon: 'none' })
    }
  }

  const handleFinish = async () => {
    if (!session) return
    const res = await Taro.showModal({
      title: '结束游戏',
      content: '结束后将不能再记分或修改记录，确定结束吗？',
      confirmText: '结束'
    })
    if (!res.confirm) return
    try {
      await finishScoreSession(session.id)
      await load()
      Taro.showToast({ title: '游戏已结束', icon: 'success' })
    } catch (error) {
      console.error('[Score] 结束牌局失败', error)
      Taro.showToast({ title: '操作失败，请重试', icon: 'none' })
    }
  }

  const handleDeleteSession = async () => {
    if (!session) return
    const res = await Taro.showModal({
      title: '删除游戏',
      content: '将删除这场游戏的全部对局记录，无法恢复。确定删除吗？',
      confirmText: '删除',
      confirmColor: '#f04438'
    })
    if (!res.confirm) return
    try {
      await deleteScoreSession(session.id)
      Taro.showToast({ title: '已删除游戏', icon: 'none' })
      setTimeout(() => Taro.navigateBack(), 400)
    } catch (error) {
      console.error('[Score] 删除牌局失败', error)
      Taro.showToast({ title: '删除失败，请重试', icon: 'none' })
    }
  }

  if (loading) {
    return <View className={styles.loading}>加载中...</View>
  }

  if (!session) {
    return <View className={styles.loading}>游戏不存在</View>
  }

  const ranking = session.players
    .map((player, index) => ({ player, total: sumScores(session.rounds, index) }))
    .sort((a, b) => b.total - a.total)

  const landlord = session.players.find((player) => player.id === landlordId)
  const ddzPreview = buildDdzScores(
    session.players.map((player) => player.id),
    landlordId,
    winnerSide
  )
  const mahjongSum = session.players.reduce(
    (total, player) => total + (draftScores[player.id] || 0),
    0
  )
  const mahjongReady =
    mahjongSum === 0 && session.players.some((player) => (draftScores[player.id] || 0) !== 0)

  const customConfig = session.config || { mode: 'single' as const, base: 1 }
  const customPreview =
    session.gameType === 'custom'
      ? customConfig.mode === 'team'
        ? buildTeamScores(
            session.players.map((player) => player.id),
            teamSide,
            roundBase || customConfig.base
          )
        : buildWinnerScores(
            session.players.map((player) => player.id),
            winnerId,
            customConfig.base
          )
      : []

  return (
    <View className={styles.page}>
      <View className={styles.boardCard}>
        <View className={styles.boardHeader}>
          <Text className={styles.boardTitle}>积分榜</Text>
          <View className={styles.boardTag}>
            <Text className={styles.boardTagText}>
              {gameLabel(session)} · {session.rounds.length} 局
            </Text>
          </View>
        </View>

        {ranking.map((item, index) => (
          <View
            key={item.player.id}
            className={classnames(
              styles.boardRow,
              index === 0 && item.total !== 0 && styles.boardFirst
            )}
          >
            <View
              className={classnames(styles.rankBadge, index === 0 && item.total !== 0 && styles.rankFirst)}
            >
              <Text
                className={classnames(
                  styles.rankText,
                  index === 0 && item.total !== 0 && styles.rankTextFirst
                )}
              >
                {index + 1}
              </Text>
            </View>
            <Text className={styles.boardName}>{item.player.name}</Text>
            <Text
              className={classnames(
                styles.boardScore,
                item.total > 0 ? styles.positive : item.total < 0 ? styles.negative : ''
              )}
            >
              {formatScoreValue(item.total)}
            </Text>
          </View>
        ))}

        <Text className={styles.boardHint}>
          {session.finished ? '游戏已结束，记录已锁定' : `下一局：第 ${session.rounds.length + 1} 局`}
        </Text>
      </View>

      {!session.finished ? (
        <View className={styles.entryCard}>
          {session.gameType === 'ddz' ? (
            <View>
              <Text className={styles.entryTitle}>谁当地主</Text>
              <View className={styles.chipRow}>
                {session.players.map((player) => (
                  <View
                    key={player.id}
                    className={classnames(
                      styles.playerChip,
                      landlordId === player.id && styles.playerChipActive
                    )}
                    onClick={() => setLandlordId(player.id)}
                  >
                    <Text
                      className={classnames(
                        styles.playerChipText,
                        landlordId === player.id && styles.playerChipTextActive
                      )}
                    >
                      {player.name}
                    </Text>
                  </View>
                ))}
              </View>

              <Text className={styles.entryTitle}>本局谁赢</Text>
              <View className={styles.winRow}>
                <View
                  className={classnames(
                    styles.winBtn,
                    winnerSide === 'landlord' && styles.winBtnActive
                  )}
                  onClick={() => setWinnerSide('landlord')}
                >
                  <Text
                    className={classnames(
                      styles.winBtnText,
                      winnerSide === 'landlord' && styles.winBtnTextActive
                    )}
                  >
                    地主赢
                  </Text>
                  <Text className={styles.winHint}>地主 +2 · 农民 -1</Text>
                </View>
                <View
                  className={classnames(
                    styles.winBtn,
                    winnerSide === 'farmer' && styles.winBtnActive
                  )}
                  onClick={() => setWinnerSide('farmer')}
                >
                  <Text
                    className={classnames(
                      styles.winBtnText,
                      winnerSide === 'farmer' && styles.winBtnTextActive
                    )}
                  >
                    农民赢
                  </Text>
                  <Text className={styles.winHint}>农民 +1 · 地主 -2</Text>
                </View>
              </View>

              <View className={styles.previewRow}>
                {session.players.map((player, index) => (
                  <View key={player.id} className={styles.previewChip}>
                    <Text className={styles.previewName}>{player.name}</Text>
                    <Text
                      className={classnames(
                        styles.previewValue,
                        (ddzPreview[index] || 0) > 0
                          ? styles.positive
                          : (ddzPreview[index] || 0) < 0
                            ? styles.negative
                            : ''
                      )}
                    >
                      {formatScoreValue(ddzPreview[index] || 0)}
                    </Text>
                  </View>
                ))}
              </View>

              <View
                className={classnames(
                  styles.submitBtn,
                  roundSaving && styles.submitBtnDisabled
                )}
                onClick={handleAddRound}
              >
                <Text className={styles.submitText}>
                  {roundSaving
                    ? '记录中...'
                    : `记下这一局（地主：${landlord ? landlord.name : '未选'}）`}
                </Text>
              </View>
            </View>
          ) : session.gameType === 'mahjong' ? (
            <View>
              <Text className={styles.entryTitle}>本局得分</Text>
              <Text className={styles.entryTip}>
                每人填写本局得分，合计必须为 0。例如自摸：一家 +6、其余各 -2。
              </Text>
              {session.players.map((player) => {
                const value = draftScores[player.id] || 0
                return (
                  <View key={player.id} className={styles.stepRow}>
                    <Text className={styles.stepName}>{player.name}</Text>
                    <View className={styles.stepControls}>
                      <View className={styles.stepBtn} onClick={() => changeDraft(player.id, -1)}>
                        <Text className={styles.stepBtnText}>−</Text>
                      </View>
                      <Text
                        className={classnames(
                          styles.stepValue,
                          value > 0 ? styles.positive : value < 0 ? styles.negative : ''
                        )}
                      >
                        {formatScoreValue(value)}
                      </Text>
                      <View className={styles.stepBtn} onClick={() => changeDraft(player.id, 1)}>
                        <Text className={styles.stepBtnText}>＋</Text>
                      </View>
                    </View>
                  </View>
                )
              })}

              <View className={styles.sumRow}>
                <Text
                  className={classnames(
                    styles.sumText,
                    mahjongSum !== 0 && styles.sumTextError
                  )}
                >
                  合计 {formatScoreValue(mahjongSum)}
                </Text>
                <Text className={styles.sumHint}>
                  {mahjongSum === 0 ? '可以提交' : '合计需要为 0'}
                </Text>
              </View>

              <View
                className={classnames(
                  styles.submitBtn,
                  (!mahjongReady || roundSaving) && styles.submitBtnDisabled
                )}
                onClick={handleAddRound}
              >
                <Text className={styles.submitText}>{roundSaving ? '记录中...' : '记下这一局'}</Text>
              </View>
            </View>
          ) : (
            <View>
              {customConfig.mode === 'team' ? (
                <View>
                  <Text className={styles.entryTitle}>本局哪队赢</Text>
                  <View className={styles.winRow}>
                    <View
                      className={classnames(
                        styles.winBtn,
                        teamSide === 0 && styles.winBtnActive
                      )}
                      onClick={() => setTeamSide(0)}
                    >
                      <Text
                        className={classnames(
                          styles.winBtnText,
                          teamSide === 0 && styles.winBtnTextActive
                        )}
                      >
                        队伍 A
                      </Text>
                      <Text className={styles.winHint}>
                        {session.players
                          .filter((_, index) => index % 2 === 0)
                          .map((player) => player.name)
                          .join('、')}
                      </Text>
                    </View>
                    <View
                      className={classnames(
                        styles.winBtn,
                        teamSide === 1 && styles.winBtnActive
                      )}
                      onClick={() => setTeamSide(1)}
                    >
                      <Text
                        className={classnames(
                          styles.winBtnText,
                          teamSide === 1 && styles.winBtnTextActive
                        )}
                      >
                        队伍 B
                      </Text>
                      <Text className={styles.winHint}>
                        {session.players
                          .filter((_, index) => index % 2 === 1)
                          .map((player) => player.name)
                          .join('、')}
                      </Text>
                    </View>
                  </View>

                  <Text className={styles.entryTitle}>本局升几级</Text>
                  <View className={styles.chipRow}>
                    {[1, 2, 3].map((level) => {
                      const active = (roundBase || customConfig.base) === level
                      return (
                        <View
                          key={level}
                          className={classnames(
                            styles.playerChip,
                            active && styles.playerChipActive
                          )}
                          onClick={() => setRoundBase(level)}
                        >
                          <Text
                            className={classnames(
                              styles.playerChipText,
                              active && styles.playerChipTextActive
                            )}
                          >
                            升 {level} 级
                          </Text>
                        </View>
                      )
                    })}
                  </View>
                </View>
              ) : (
                <View>
                  <Text className={styles.entryTitle}>本局赢家</Text>
                  <View className={styles.chipRow}>
                    {session.players.map((player) => (
                      <View
                        key={player.id}
                        className={classnames(
                          styles.playerChip,
                          winnerId === player.id && styles.playerChipActive
                        )}
                        onClick={() => setWinnerId(player.id)}
                      >
                        <Text
                          className={classnames(
                            styles.playerChipText,
                            winnerId === player.id && styles.playerChipTextActive
                          )}
                        >
                          {player.name}
                        </Text>
                      </View>
                    ))}
                  </View>
                  <Text className={styles.entryTip}>
                    赢家 +{(session.players.length - 1) * customConfig.base}，其余每人 -
                    {customConfig.base}。
                  </Text>
                </View>
              )}

              <View className={styles.previewRow}>
                {session.players.map((player, index) => (
                  <View key={player.id} className={styles.previewChip}>
                    <Text className={styles.previewName}>{player.name}</Text>
                    <Text
                      className={classnames(
                        styles.previewValue,
                        (customPreview[index] || 0) > 0
                          ? styles.positive
                          : (customPreview[index] || 0) < 0
                            ? styles.negative
                            : ''
                      )}
                    >
                      {formatScoreValue(customPreview[index] || 0)}
                    </Text>
                  </View>
                ))}
              </View>

              <View
                className={classnames(
                  styles.submitBtn,
                  roundSaving && styles.submitBtnDisabled
                )}
                onClick={handleAddRound}
              >
                <Text className={styles.submitText}>
                  {roundSaving
                    ? '记录中...'
                    : customConfig.mode === 'team'
                      ? `记下这一局（队伍 ${teamSide === 0 ? 'A' : 'B'} 赢）`
                      : `记下这一局（赢家：${
                          session.players.find((player) => player.id === winnerId)?.name || '未选'
                        }）`}
                </Text>
              </View>
            </View>
          )}
        </View>
      ) : null}

      <View className={styles.historyCard}>
        <View className={styles.historyHeader}>
          <Text className={styles.historyTitle}>对局记录</Text>
          <Text className={styles.historyCount}>{session.rounds.length} 局</Text>
        </View>

        {session.rounds.length === 0 ? (
          <Text className={styles.historyEmpty}>还没有对局，记下第一局后这里会显示记录。</Text>
        ) : (
          session.rounds.map((round, index) => (
            <View key={round.id} className={styles.roundItem}>
              <View className={styles.roundTop}>
                <Text className={styles.roundTitle}>第 {session.rounds.length - index} 局</Text>
                <Text className={styles.roundTime}>{formatRelative(round.createdAt)}</Text>
              </View>
              <Text className={styles.roundSummary}>{round.summary}</Text>
              <View className={styles.roundScores}>
                {session.players.map((player, playerIndex) => {
                  const value = round.scores[playerIndex] || 0
                  return (
                    <View key={player.id} className={styles.roundScoreChip}>
                      <Text className={styles.roundScoreName}>{player.name}</Text>
                      <Text
                        className={classnames(
                          styles.roundScoreValue,
                          value > 0 ? styles.positive : value < 0 ? styles.negative : ''
                        )}
                      >
                        {formatScoreValue(value)}
                      </Text>
                    </View>
                  )
                })}
              </View>
              {!session.finished ? (
                <View className={styles.roundDelete} onClick={() => handleDeleteRound(round.id)}>
                  <Text className={styles.roundDeleteText}>删除这一局</Text>
                </View>
              ) : null}
            </View>
          ))
        )}
      </View>

      <View className={styles.actions}>
        {!session.finished ? (
          <View className={styles.finishBtn} onClick={handleFinish}>
            <Text className={styles.finishText}>结束游戏</Text>
          </View>
        ) : null}
        <View className={styles.deleteBtn} onClick={handleDeleteSession}>
          <Text className={styles.deleteText}>删除这场游戏</Text>
        </View>
      </View>
    </View>
  )
}
