import React from 'react'
import { View, Text } from '@tarojs/components'
import classnames from 'classnames'
import { Memo } from '@/types'
import { tagTintOf } from '@/config/constants'
import { memoStatusLabel, memoStatusVariant } from '@/utils/memo'
import { formatRelative, formatRemind } from '@/utils/format'
import styles from './index.module.scss'

interface MemoCardProps {
  memo: Memo
  onClick?: () => void
  onToggle?: () => void
}

export default function MemoCard({ memo, onClick, onToggle }: MemoCardProps) {
  const variant = memoStatusVariant(memo)
  const expired = variant === 'expired'
  const summary = memo.content.replace(/\n+/g, ' ').trim() || '暂无正文'

  return (
    <View className={styles.card} onClick={onClick}>
      <View
        className={classnames(styles.checkbox, memo.completed && styles.checkboxDone)}
        onClick={(event) => {
          event.stopPropagation()
          onToggle && onToggle()
        }}
      >
        {memo.completed ? <Text className={styles.checkMark}>✓</Text> : null}
      </View>

      <View className={styles.body}>
        <View className={styles.titleRow}>
          <Text className={classnames(styles.title, memo.completed && styles.titleDone)}>
            {memo.title}
          </Text>
          {memo.pinned ? <Text className={styles.pinTag}>置顶</Text> : null}
          <Text className={classnames(styles.statusTag, styles[variant])}>{memoStatusLabel(memo)}</Text>
        </View>

        {memo.remindAt ? (
          <Text className={classnames(styles.remind, expired && styles.remindExpired)}>
            {formatRemind(memo.remindAt)}
          </Text>
        ) : null}

        <Text className={styles.summary}>{summary}</Text>

        {memo.tags.length > 0 ? (
          <View className={styles.tagRow}>
            {memo.tags.slice(0, 3).map((tag) => {
              const tint = tagTintOf(tag)
              return (
                <Text key={tag} className={classnames(styles.tag, styles[tint])}>
                  {tag}
                </Text>
              )
            })}
            {memo.tags.length > 3 ? <Text className={styles.moreTag}>+{memo.tags.length - 3}</Text> : null}
          </View>
        ) : null}

        <View className={styles.footer}>
          <Text className={styles.time}>更新于 {formatRelative(memo.updatedAt)}</Text>
          <Text className={styles.more}>查看详情 ›</Text>
        </View>
      </View>
    </View>
  )
}
