import React, { useState } from 'react'
import { View, Text } from '@tarojs/components'
import Taro, { useDidShow, useShareAppMessage } from '@tarojs/taro'
import { fetchScoreSessions } from '@/services/api'
import { isEncryptionEnabled, isUnlocked } from '@/services/db'
import { ScoreSession } from '@/types'
import { formatScoreValue, sumScores } from '@/utils/score'
import { formatRelative } from '@/utils/format'
import { syncTabBarSelected } from '@/utils/tabbar'
import EmptyState from '@/components/EmptyState'
import classnames from 'classnames'
import styles from './index.module.scss'

const gameLabel = (session: ScoreSession): string => {
  if (session.gameType === 'ddz') return '斗地主'
  if (session.gameType === 'mahjong') return '麻将'
  return session.customName || '其他棋牌'
}

const QUICK_GAMES = [
  { key: 'ddz', label: '斗地主', mark: '斗' },
  { key: 'mahjong', label: '麻将', mark: '麻' },
  { key: 'guandan', label: '掼蛋', mark: '掼' },
  { key: 'shengji', label: '升级', mark: '升' },
  { key: 'wuziqi', label: '五子棋', mark: '棋' }
]

export default function ScoreListPage() {
  const [sessions, setSessions] = useState<ScoreSession[]>([])
  const [loading, setLoading] = useState(true)

  useShareAppMessage(() => ({
    title: '游戏积分 · 斗地主、麻将、掼蛋一键记分',
    path: '/pages/score/index'
  }))

  const load = async () => {
    if (isEncryptionEnabled() && !isUnlocked()) {
      Taro.reLaunch({ url: '/pages/unlock/index' })
      return
    }
    try {
      const list = await fetchScoreSessions()
      setSessions(list)
      syncTabBarSelected(2)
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

  const goSetup = (game?: string) =>
    Taro.navigateTo({
      url: game ? `/pages/score/setup/index?game=${game}` : '/pages/score/setup/index'
    })
  const goPlay = (id: string) => Taro.navigateTo({ url: `/pages/score/play/index?id=${id}` })

  const activeCount = sessions.filter((session) => !session.finished).length

  return (
    <View className={styles.page}>
      <View className={styles.hero}>
        <Text className={styles.heroTitle}>游戏积分</Text>
        <Text className={styles.heroSub}>斗地主 · 麻将 · 数据只存本机</Text>
        <View className={styles.heroMeta}>
          <Text className={styles.heroMetaText}>共 {sessions.length} 场</Text>
          <Text className={styles.heroDot}>·</Text>
          <Text className={styles.heroMetaText}>进行中 {activeCount} 场</Text>
        </View>
      </View>

      {loading ? (
        <View className={styles.loading}>加载中...</View>
      ) : sessions.length === 0 ? (
        <View className={styles.emptyWrap}>
          <EmptyState title="还没有游戏记录" desc="选一个玩法，录入玩家后开始记分" />
          <View className={styles.quickGrid}>
            {QUICK_GAMES.map((game, index) => (
              <View
                key={game.key}
                className={classnames(
                  styles.quickBtn,
                  index === QUICK_GAMES.length - 1 &&
                    QUICK_GAMES.length % 2 === 1 &&
                    styles.quickBtnWide
                )}
                onClick={() => goSetup(game.key)}
              >
                <View className={styles.quickMark}>
                  <Text className={styles.quickMarkText}>{game.mark}</Text>
                </View>
                <Text className={styles.quickBtnText}>{game.label}</Text>
              </View>
            ))}
          </View>
        </View>
      ) : (
        <View className={styles.list}>
          {sessions.map((session) => {
            const totals = session.players.map((player, index) => ({
              player,
              total: sumScores(session.rounds, index)
            }))
            const leader = [...totals].sort((a, b) => b.total - a.total)[0]
            return (
              <View key={session.id} className={styles.card} onClick={() => goPlay(session.id)}>
                <View className={styles.cardTop}>
                  <View className={styles.tag}>
                    <Text className={styles.tagText}>{gameLabel(session)}</Text>
                  </View>
                  <Text
                    className={`${styles.status} ${
                      session.finished ? styles.statusDone : styles.statusActive
                    }`}
                  >
                    {session.finished ? '已结束' : '进行中'}
                  </Text>
                </View>

                <Text className={styles.players}>
                  {session.players.map((player) => player.name).join(' · ')}
                </Text>

                <View className={styles.scoreRow}>
                  {totals.map((item) => (
                    <View key={item.player.id} className={styles.scoreChip}>
                      <Text className={styles.scoreName}>{item.player.name}</Text>
                      <Text
                        className={`${styles.scoreValue} ${
                          item.total > 0 ? styles.positive : item.total < 0 ? styles.negative : ''
                        }`}
                      >
                        {formatScoreValue(item.total)}
                      </Text>
                    </View>
                  ))}
                </View>

                <View className={styles.cardBottom}>
                  <Text className={styles.meta}>
                    {session.rounds.length} 局 · {formatRelative(session.updatedAt)}
                  </Text>
                  <Text className={styles.leader}>
                    {leader && leader.total > 0 ? `${leader.player.name} 领先` : '暂无得分'}
                  </Text>
                </View>
              </View>
            )
          })}
        </View>
      )}

      <View className={styles.fab} onClick={() => goSetup()}>
        <Text className={styles.fabText}>＋ 新建游戏</Text>
      </View>
    </View>
  )
}
