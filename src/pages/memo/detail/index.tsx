import React, { useState } from 'react'
import { View, Text } from '@tarojs/components'
import Taro, { useDidShow, useRouter } from '@tarojs/taro'
import {
  deleteMemo,
  fetchMemoById,
  toggleMemoArchived,
  toggleMemoCompleted,
  toggleMemoPinned
} from '@/services/api'
import { Memo } from '@/types'
import { tagTintOf } from '@/config/constants'
import { memoStatusLabel, memoStatusVariant } from '@/utils/memo'
import { formatDateTime } from '@/utils/format'
import classnames from 'classnames'
import styles from './index.module.scss'

export default function MemoDetailPage() {
  const router = useRouter()
  const memoId = router.params.id || ''

  const [memo, setMemo] = useState<Memo | null>(null)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)

  const load = async () => {
    if (!memoId) {
      Taro.showToast({ title: '备忘不存在', icon: 'none' })
      setLoading(false)
      return
    }
    try {
      const detail = await fetchMemoById(memoId)
      if (!detail) {
        Taro.showToast({ title: '备忘不存在', icon: 'none' })
        return
      }
      setMemo(detail)
    } catch (error) {
      console.error('[MemoDetail] 加载失败', error)
      Taro.showToast({ title: '加载失败，请重试', icon: 'none' })
    } finally {
      setLoading(false)
    }
  }

  useDidShow(() => {
    load()
  })

  const runAction = async (action: () => Promise<Memo>, successText: string) => {
    if (submitting) return
    setSubmitting(true)
    try {
      await action()
      Taro.showToast({ title: successText, icon: 'success' })
      await load()
    } catch (error) {
      console.error('[MemoDetail] 操作失败', error)
      Taro.showToast({ title: '操作失败，请重试', icon: 'none' })
    } finally {
      setSubmitting(false)
    }
  }

  const handleComplete = () => {
    if (!memo) return
    runAction(() => toggleMemoCompleted(memo.id), memo.completed ? '已恢复' : '已完成')
  }

  const handlePin = () => {
    if (!memo) return
    runAction(() => toggleMemoPinned(memo.id), memo.pinned ? '已取消置顶' : '已置顶')
  }

  const handleArchive = () => {
    if (!memo) return
    runAction(() => toggleMemoArchived(memo.id), memo.archived ? '已移出归档' : '已归档')
  }

  const handleDelete = async () => {
    if (!memo) return
    const res = await Taro.showModal({
      title: '删除备忘',
      content: '删除后不可恢复，确定删除这条备忘吗？',
      confirmText: '删除',
      confirmColor: '#f04438'
    })
    if (!res.confirm) return
    try {
      await deleteMemo(memo.id)
      Taro.showToast({ title: '已删除', icon: 'success' })
      setTimeout(() => Taro.navigateBack(), 400)
    } catch (error) {
      console.error('[MemoDetail] 删除失败', error)
      Taro.showToast({ title: '删除失败，请重试', icon: 'none' })
    }
  }

  if (loading) {
    return <View className={styles.loading}>加载中...</View>
  }

  if (!memo) {
    return <View className={styles.loading}>备忘不存在或已删除</View>
  }

  const variant = memoStatusVariant(memo)

  return (
    <View className={styles.page}>
      <View className={styles.headCard}>
        <View className={styles.titleRow}>
          <View
            className={classnames(styles.checkbox, memo.completed && styles.checkboxDone)}
            onClick={handleComplete}
          >
            {memo.completed ? <Text className={styles.checkMark}>✓</Text> : null}
          </View>
          <Text className={classnames(styles.title, memo.completed && styles.titleDone)}>{memo.title}</Text>
        </View>

        <View className={styles.metaRow}>
          <Text className={classnames(styles.statusTag, styles[variant])}>{memoStatusLabel(memo)}</Text>
          {memo.pinned ? <Text className={styles.pinTag}>置顶</Text> : null}
          {memo.tags.map((tag) => {
            const tint = tagTintOf(tag)
            return (
              <Text key={tag} className={classnames(styles.tag, styles[tint])}>
                {tag}
              </Text>
            )
          })}
        </View>

        <Text className={styles.time}>更新于 {formatDateTime(memo.updatedAt)}</Text>
        <Text className={styles.time}>创建于 {formatDateTime(memo.createdAt)}</Text>
        {memo.remindAt ? (
          <Text className={styles.remind}>备忘时间 {formatDateTime(memo.remindAt)}</Text>
        ) : null}
      </View>

      <View className={styles.contentCard}>
        <Text className={styles.sectionTitle}>正文</Text>
        <Text className={styles.content}>{memo.content || '暂无正文'}</Text>
      </View>

      <View className={styles.actionCard}>
        <View className={styles.actionRow} onClick={handleComplete}>
          <Text className={styles.actionLabel}>{memo.completed ? '恢复为待办' : '标记为已完成'}</Text>
          <Text className={styles.actionValue}>{memo.completed ? '已完成' : '待办'}</Text>
        </View>
        <View className={styles.actionRow} onClick={handlePin}>
          <Text className={styles.actionLabel}>{memo.pinned ? '取消置顶' : '置顶备忘'}</Text>
          <Text className={styles.actionValue}>{memo.pinned ? '已置顶' : '未置顶'}</Text>
        </View>
        <View className={styles.actionRow} onClick={handleArchive}>
          <Text className={styles.actionLabel}>{memo.archived ? '移出归档' : '归档备忘'}</Text>
          <Text className={styles.actionValue}>{memo.archived ? '已归档' : '未归档'}</Text>
        </View>
      </View>

      <View className={styles.footer}>
        <View className={styles.deleteBtn} onClick={handleDelete}>
          <Text className={styles.deleteText}>删除</Text>
        </View>
        <View
          className={styles.editBtn}
          onClick={() => Taro.navigateTo({ url: `/pages/memo/edit/index?id=${memo.id}` })}
        >
          <Text className={styles.editText}>编辑备忘</Text>
        </View>
      </View>
    </View>
  )
}
