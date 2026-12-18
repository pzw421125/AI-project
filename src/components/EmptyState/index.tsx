import React from 'react'
import { View, Text } from '@tarojs/components'
import styles from './index.module.scss'

interface EmptyStateProps {
  title: string
  desc?: string
  actionText?: string
  onAction?: () => void
}

export default function EmptyState({ title, desc, actionText, onAction }: EmptyStateProps) {
  return (
    <View className={styles.empty}>
      <View className={styles.art}>
        <View className={styles.artInner} />
        <View className={styles.artLine} />
      </View>
      <Text className={styles.title}>{title}</Text>
      {desc ? <Text className={styles.desc}>{desc}</Text> : null}
      {actionText && onAction ? (
        <View className={styles.action} onClick={onAction}>
          <Text className={styles.actionText}>{actionText}</Text>
        </View>
      ) : null}
    </View>
  )
}
