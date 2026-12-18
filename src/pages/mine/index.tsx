import React, { useState } from 'react'
import { View, Text } from '@tarojs/components'
import Taro, { useDidShow, useShareAppMessage } from '@tarojs/taro'
import { clearCompletedMemos, fetchMemoStats, resetDemoData } from '@/services/api'
import { isEncryptionEnabled, isUnlocked } from '@/services/db'
import { MemoStats } from '@/types'
import { APP_NAME, APP_SLOGAN, MAX_IMAGE_COUNT } from '@/config/constants'
import { syncTabBarSelected } from '@/utils/tabbar'
import styles from './index.module.scss'

interface RowProps {
  mark: string
  tint: 'blue' | 'orange' | 'green' | 'purple'
  label: string
  value?: string
  danger?: boolean
  onClick: () => void
}

function ActionRow({ mark, tint, label, value, danger, onClick }: RowProps) {
  return (
    <View className={styles.row} onClick={onClick}>
      <View className={`${styles.rowMark} ${danger ? styles.rowMarkDanger : styles[tint]}`}>
        <Text className={styles.rowMarkText}>{mark}</Text>
      </View>
      <Text className={`${styles.rowLabel} ${danger ? styles.rowLabelDanger : ''}`}>{label}</Text>
      {value ? <Text className={styles.rowValue}>{value}</Text> : null}
      <Text className={styles.rowArrow}>›</Text>
    </View>
  )
}

export default function MinePage() {
  const [stats, setStats] = useState<MemoStats>({ total: 0, todo: 0, done: 0 })
  const [loading, setLoading] = useState(true)

  useShareAppMessage(() => ({
    title: `${APP_NAME} · 数据仅保存在本机`,
    path: '/pages/mine/index'
  }))

  const load = async () => {
    if (isEncryptionEnabled() && !isUnlocked()) {
      Taro.reLaunch({ url: '/pages/unlock/index' })
      return
    }
    try {
      const data = await fetchMemoStats()
      setStats(data)
      syncTabBarSelected(3)
    } catch (error) {
      console.error('[Mine] 加载统计失败', error)
      Taro.showToast({ title: '加载失败，请重试', icon: 'none' })
    } finally {
      setLoading(false)
    }
  }

  useDidShow(() => {
    load()
  })

  const handleClearDone = async () => {
    if (stats.done === 0) {
      Taro.showToast({ title: '暂无已完成的备忘', icon: 'none' })
      return
    }
    const res = await Taro.showModal({
      title: '清空已完成',
      content: `将删除 ${stats.done} 条已完成的备忘，删除后不可恢复。确定继续吗？`,
      confirmText: '清空',
      confirmColor: '#f04438'
    })
    if (!res.confirm) return
    try {
      const removed = await clearCompletedMemos()
      Taro.showToast({ title: `已清空 ${removed} 条`, icon: 'none' })
      await load()
    } catch (error) {
      console.error('[Mine] 清空失败', error)
      Taro.showToast({ title: '操作失败，请重试', icon: 'none' })
    }
  }

  const handleReset = async () => {
    const res = await Taro.showModal({
      title: '重置演示数据',
      content: '将恢复示例备忘，并清空当前所有备忘与计算历史。确定继续吗？',
      confirmText: '重置',
      confirmColor: '#f04438'
    })
    if (!res.confirm) return
    try {
      await resetDemoData()
      Taro.showToast({ title: '已重置', icon: 'success' })
      setTimeout(() => Taro.switchTab({ url: '/pages/home/index' }), 500)
    } catch (error) {
      console.error('[Mine] 重置失败', error)
      Taro.showToast({ title: '重置失败，请重试', icon: 'none' })
    }
  }

  if (loading) {
    return <View className={styles.loading}>加载中...</View>
  }

  return (
    <View className={styles.page}>
      <View className={styles.hero}>
        <View className={styles.logo}>
          <Text className={styles.logoText}>记</Text>
        </View>
        <View className={styles.heroInfo}>
          <Text className={styles.appName}>{APP_NAME}</Text>
          <Text className={styles.slogan}>{APP_SLOGAN}</Text>
          <Text className={styles.localTip}>数据仅保存在本机</Text>
        </View>
      </View>

      <View className={styles.statsCard}>
        <View className={styles.statItem}>
          <Text className={styles.statValue}>{stats.total}</Text>
          <Text className={styles.statLabel}>备忘总数</Text>
        </View>
        <View className={styles.statDivider} />
        <View className={styles.statItem}>
          <Text className={`${styles.statValue} ${styles.todoValue}`}>{stats.todo}</Text>
          <Text className={styles.statLabel}>待办</Text>
        </View>
        <View className={styles.statDivider} />
        <View className={styles.statItem}>
          <Text className={`${styles.statValue} ${styles.doneValue}`}>{stats.done}</Text>
          <Text className={styles.statLabel}>已完成</Text>
        </View>
      </View>

      <View className={styles.menuCard}>
        <ActionRow
          mark="清"
          tint="orange"
          label="清空已完成"
          value={`${stats.done} 条`}
          onClick={handleClearDone}
        />
        <ActionRow mark="重" tint="purple" label="重置演示数据" onClick={handleReset} />
        <ActionRow
          mark="安"
          tint="blue"
          label="安全与备份"
          onClick={() => Taro.navigateTo({ url: '/pages/security/index' })}
        />
        <ActionRow
          mark="图"
          tint="green"
          label="图片夹"
          value={`最多 ${MAX_IMAGE_COUNT} 张`}
          onClick={() => Taro.navigateTo({ url: '/pages/photos/index' })}
        />
        <ActionRow
          mark="关"
          tint="green"
          label="关于个人备忘"
          onClick={() => Taro.navigateTo({ url: '/pages/about/index' })}
        />
      </View>

      <View className={styles.noteCard}>
        <Text className={styles.noteTitle}>小提示</Text>
        <Text className={styles.noteText}>
          点击备忘前的圆圈可以勾选待办；置顶的备忘会始终排在列表最前面。
        </Text>
      </View>

      <Text className={styles.version}>个人备忘 · 演示版</Text>
    </View>
  )
}
