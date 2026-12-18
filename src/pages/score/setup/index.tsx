import React, { useState } from 'react'
import { View, Text, Input } from '@tarojs/components'
import Taro, { useDidShow, useRouter } from '@tarojs/taro'
import { createScoreSession } from '@/services/api'
import { isEncryptionEnabled, isUnlocked } from '@/services/db'
import { ScoreGameType, ScoreMode } from '@/types'
import classnames from 'classnames'
import styles from './index.module.scss'

const DDZ_PLAYER_COUNT = 3
const MAHJONG_MIN = 3
const PLAYER_MAX = 6
const NAME_MAX_LENGTH = 8

const PLACEHOLDERS = ['张三', '李四', '王五', '赵六', '玩家五', '玩家六']

const GAME_OPTIONS: { key: ScoreGameType; mark: string; label: string; desc: string }[] = [
  { key: 'ddz', mark: '斗', label: '斗地主', desc: '3 人 · 选地主和赢家，自动加减分' },
  { key: 'mahjong', mark: '麻', label: '麻将', desc: '3-6 人 · 每人手动填写本局得分' },
  { key: 'custom', mark: '牌', label: '其他棋牌', desc: '掼蛋、升级、跑得快、保皇或自定义' }
]

const CUSTOM_PRESETS: {
  key: string
  label: string
  count: number
  mode: ScoreMode
  base: number
  tip: string
}[] = [
  {
    key: 'guandan',
    label: '掼蛋',
    count: 4,
    mode: 'team',
    base: 2,
    tip: '4 人两队（第 1、3 位一队，第 2、4 位一队），每局选赢方和升级数。'
  },
  {
    key: 'shengji',
    label: '升级/拖拉机',
    count: 4,
    mode: 'team',
    base: 1,
    tip: '4 人两队，按赢方本局升级数记分，默认每局升 1 级。'
  },
  {
    key: 'paodekuai',
    label: '跑得快',
    count: 3,
    mode: 'single',
    base: 1,
    tip: '3 人，第 1 名 +2，其余各 -1（底分 1 时）。'
  },
  {
    key: 'baohuang',
    label: '保皇',
    count: 5,
    mode: 'single',
    base: 1,
    tip: '5 人，按第 1 名记分：第 1 名 +4，其余各 -1（底分 1 时）。'
  },
  {
    key: 'wuziqi',
    label: '五子棋',
    count: 2,
    mode: 'single',
    base: 1,
    tip: '2 人对局：赢家 +1，输家 -1。象棋等双人游戏同样适用。'
  },
  {
    key: 'free',
    label: '自定义',
    count: 3,
    mode: 'single',
    base: 1,
    tip: '自选人数和计分方式，适用于象棋、五子棋等零和玩法。'
  }
]

const resizeNames = (list: string[], count: number): string[] => {
  const next = list.slice(0, count)
  while (next.length < count) next.push('')
  return next
}

export default function ScoreSetupPage() {
  const router = useRouter()
  const gameParam = router.params.game || ''
  const queryPreset = CUSTOM_PRESETS.find((item) => item.key === gameParam)
  const initialGameType: ScoreGameType =
    gameParam === 'ddz' ? 'ddz' : gameParam === 'mahjong' ? 'mahjong' : queryPreset ? 'custom' : 'ddz'
  const initialPreset = queryPreset || CUSTOM_PRESETS[0]
  const initialCount =
    initialGameType === 'ddz' ? DDZ_PLAYER_COUNT : initialGameType === 'mahjong' ? 4 : initialPreset.count

  const [gameType, setGameType] = useState<ScoreGameType>(initialGameType)
  const [presetKey, setPresetKey] = useState(initialPreset.key)
  const [mode, setMode] = useState<ScoreMode>(initialPreset.mode)
  const [base, setBase] = useState(initialPreset.base)
  const [names, setNames] = useState<string[]>(() =>
    resizeNames(['', '', '', '', '', ''], initialCount)
  )
  const [busy, setBusy] = useState(false)

  useDidShow(() => {
    if (isEncryptionEnabled() && !isUnlocked()) {
      Taro.reLaunch({ url: '/pages/unlock/index' })
    }
  })

  const preset = CUSTOM_PRESETS.find((item) => item.key === presetKey) || CUSTOM_PRESETS[0]
  const visibleNames = gameType === 'ddz' ? names.slice(0, DDZ_PLAYER_COUNT) : names
  const playerMin = gameType === 'mahjong' ? MAHJONG_MIN : 2
  const lockedInfo = (() => {
    if (gameParam === 'ddz') {
      return { mark: '斗', label: '斗地主', desc: '3 人 · 选地主和赢家，自动加减分' }
    }
    if (gameParam === 'mahjong') {
      return { mark: '麻', label: '麻将', desc: '3-6 人 · 每人手动填写本局得分' }
    }
    if (queryPreset) {
      return { mark: '牌', label: queryPreset.label, desc: queryPreset.tip }
    }
    return null
  })()
  const showPlayerTools =
    (gameType === 'mahjong' || (gameType === 'custom' && mode === 'single')) &&
    presetKey !== 'wuziqi'

  const changeGame = (type: ScoreGameType) => {
    setGameType(type)
    if (type === 'ddz') {
      setNames((prev) => resizeNames(prev, DDZ_PLAYER_COUNT))
      return
    }
    if (type === 'mahjong') {
      setNames((prev) => resizeNames(prev, Math.max(4, Math.min(prev.length, PLAYER_MAX))))
      return
    }
    setMode(preset.mode)
    setBase(preset.base)
    setNames((prev) => resizeNames(prev, preset.count))
  }

  const applyPreset = (key: string) => {
    const target = CUSTOM_PRESETS.find((item) => item.key === key)
    if (!target) return
    setPresetKey(key)
    setMode(target.mode)
    setBase(target.base)
    setNames((prev) => resizeNames(prev, target.count))
  }

  const changeMode = (next: ScoreMode) => {
    setMode(next)
    if (next === 'team') {
      setNames((prev) => {
        const count =
          prev.length < 4 ? 4 : prev.length % 2 === 0 ? prev.length : Math.min(prev.length + 1, PLAYER_MAX)
        return resizeNames(prev, count)
      })
    }
  }

  const updateName = (index: number, value: string) => {
    setNames(
      names.map((name, itemIndex) =>
        itemIndex === index ? value.slice(0, NAME_MAX_LENGTH) : name
      )
    )
  }

  const addPlayer = () => {
    if (names.length >= PLAYER_MAX) {
      Taro.showToast({ title: '最多 6 位玩家', icon: 'none' })
      return
    }
    setNames(names.concat(''))
  }

  const removePlayer = () => {
    if (names.length <= playerMin) {
      Taro.showToast({ title: `至少保留 ${playerMin} 位玩家`, icon: 'none' })
      return
    }
    setNames(names.slice(0, -1))
  }

  const handleStart = async () => {
    if (busy) return
    const playerNames = visibleNames.map((name) => name.trim())
    if (playerNames.some((name) => !name)) {
      Taro.showToast({ title: '请填写所有玩家姓名', icon: 'none' })
      return
    }
    if (new Set(playerNames).size !== playerNames.length) {
      Taro.showToast({ title: '玩家姓名不能重复', icon: 'none' })
      return
    }
    setBusy(true)
    try {
      const session = await createScoreSession(
        gameType,
        playerNames,
        gameType === 'custom'
          ? {
              customName: preset.key === 'free' ? '其他棋牌' : preset.label,
              mode,
              base
            }
          : undefined
      )
      Taro.redirectTo({ url: `/pages/score/play/index?id=${session.id}` })
    } catch (error) {
      console.error('[Score] 创建牌局失败', error)
      Taro.showToast({ title: (error as Error).message || '创建失败，请重试', icon: 'none' })
    } finally {
      setBusy(false)
    }
  }

  const tipText = () => {
    if (gameType === 'ddz') return '斗地主固定 3 人，每局开始前选择谁当地主。'
    if (gameType === 'mahjong') return '麻将支持 3-6 人，每局每人得分合计需要为 0。'
    return preset.tip
  }

  return (
    <View className={styles.page}>
      {lockedInfo ? (
        <View className={styles.card}>
          <View className={styles.lockedRow}>
            <View className={styles.optionMark}>
              <Text className={styles.optionMarkText}>{lockedInfo.mark}</Text>
            </View>
            <View className={styles.optionInfo}>
              <Text className={styles.optionLabel}>{lockedInfo.label}</Text>
              <Text className={styles.optionDesc}>{lockedInfo.desc}</Text>
            </View>
          </View>
        </View>
      ) : (
        <View className={styles.card}>
          <Text className={styles.cardTitle}>选择玩法</Text>
        <View className={styles.optionList}>
          {GAME_OPTIONS.map((option) => (
            <View
              key={option.key}
              className={classnames(
                styles.optionRow,
                gameType === option.key && styles.optionRowActive
              )}
              onClick={() => changeGame(option.key)}
            >
              <View className={styles.optionMark}>
                <Text className={styles.optionMarkText}>{option.mark}</Text>
              </View>
              <View className={styles.optionInfo}>
                <Text className={styles.optionLabel}>{option.label}</Text>
                <Text className={styles.optionDesc}>{option.desc}</Text>
              </View>
              <View
                className={classnames(
                  styles.radio,
                  gameType === option.key && styles.radioActive
                )}
              >
                {gameType === option.key ? <View className={styles.radioDot} /> : null}
              </View>
            </View>
          ))}
        </View>

        {gameType === 'custom' ? (
          <View className={styles.presetWrap}>
            <Text className={styles.presetTitle}>具体玩法</Text>
            <View className={styles.presetRow}>
              {CUSTOM_PRESETS.map((item) => (
                <View
                  key={item.key}
                  className={classnames(
                    styles.presetChip,
                    presetKey === item.key && styles.presetChipActive
                  )}
                  onClick={() => applyPreset(item.key)}
                >
                  <Text
                    className={classnames(
                      styles.presetText,
                      presetKey === item.key && styles.presetTextActive
                    )}
                  >
                    {item.label}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        ) : null}
        </View>
      )}

      <View className={styles.card}>
        <View className={styles.cardHeader}>
          <Text className={styles.cardTitle}>玩家姓名</Text>
          <Text className={styles.playerCount}>{visibleNames.length} 人</Text>
        </View>

        {gameType === 'custom' && mode === 'team' ? (
          <Text className={styles.teamHint}>队伍 A：第 1、3、5 位 · 队伍 B：第 2、4、6 位</Text>
        ) : null}

        {visibleNames.map((name, index) => (
          <View key={index} className={styles.playerRow}>
            <View className={styles.playerIndex}>
              <Text className={styles.playerIndexText}>{index + 1}</Text>
            </View>
            <Input
              className={styles.playerInput}
              value={name}
              maxlength={NAME_MAX_LENGTH}
              placeholder={`玩家${index + 1}（如 ${PLACEHOLDERS[index]}）`}
              placeholderStyle="color: #b7bdc8"
              onInput={(event) => updateName(index, event.detail.value)}
            />
          </View>
        ))}

        {showPlayerTools ? (
          <View className={styles.tools}>
            <View
              className={classnames(
                styles.toolBtn,
                names.length <= playerMin && styles.toolBtnDisabled
              )}
              onClick={removePlayer}
            >
              <Text className={styles.toolBtnText}>减少一位</Text>
            </View>
            <View
              className={classnames(
                styles.toolBtn,
                names.length >= PLAYER_MAX && styles.toolBtnDisabled
              )}
              onClick={addPlayer}
            >
              <Text className={styles.toolBtnText}>添加一位</Text>
            </View>
          </View>
        ) : null}

        {gameType === 'custom' ? (
          <View className={styles.settings}>
            <View className={styles.settingRow}>
              <Text className={styles.settingLabel}>计分方式</Text>
              <View className={styles.settingChips}>
                <View
                  className={classnames(
                    styles.settingChip,
                    mode === 'single' && styles.settingChipActive
                  )}
                  onClick={() => changeMode('single')}
                >
                  <Text
                    className={classnames(
                      styles.settingChipText,
                      mode === 'single' && styles.settingChipTextActive
                    )}
                  >
                    单人赢家
                  </Text>
                </View>
                <View
                  className={classnames(
                    styles.settingChip,
                    mode === 'team' && styles.settingChipActive
                  )}
                  onClick={() => changeMode('team')}
                >
                  <Text
                    className={classnames(
                      styles.settingChipText,
                      mode === 'team' && styles.settingChipTextActive
                    )}
                  >
                    两队对抗
                  </Text>
                </View>
              </View>
            </View>

            <View className={styles.settingRow}>
              <Text className={styles.settingLabel}>
                {mode === 'team' ? '默认升级数' : '底分'}
              </Text>
              <View className={styles.settingChips}>
                {[1, 2, 3].map((value) => (
                  <View
                    key={value}
                    className={classnames(
                      styles.settingChip,
                      base === value && styles.settingChipActive
                    )}
                    onClick={() => setBase(value)}
                  >
                    <Text
                      className={classnames(
                        styles.settingChipText,
                        base === value && styles.settingChipTextActive
                      )}
                    >
                      {value} 分
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          </View>
        ) : null}

        <Text className={styles.tip}>{tipText()}</Text>
      </View>

      <View className={styles.startBtn} onClick={handleStart}>
        <Text className={styles.startText}>{busy ? '创建中...' : '开始记分'}</Text>
      </View>
    </View>
  )
}
