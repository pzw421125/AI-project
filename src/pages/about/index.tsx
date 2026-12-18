import React from 'react'
import { View, Text } from '@tarojs/components'
import { APP_NAME, APP_SLOGAN, APP_VERSION } from '@/config/constants'
import styles from './index.module.scss'

const FEATURES = [
  '新建、编辑与删除备忘',
  '待办勾选与完成状态',
  '置顶、归档与标签筛选',
  '关键词搜索与本地保存',
  '主密码加密与本地解锁',
  '备份导出与剪贴板恢复',
  '计算器与计算历史'
]

export default function AboutPage() {
  return (
    <View className={styles.page}>
      <View className={styles.hero}>
        <View className={styles.logo}>
          <Text className={styles.logoText}>记</Text>
        </View>
        <Text className={styles.appName}>{APP_NAME}</Text>
        <Text className={styles.slogan}>{APP_SLOGAN}</Text>
        <Text className={styles.version}>版本 {APP_VERSION}</Text>
      </View>

      <View className={styles.card}>
        <Text className={styles.title}>关于应用</Text>
        <Text className={styles.paragraph}>
          个人备忘是一款轻量的记录工具，用来随手记下想法、清单和待办。所有内容都保存在本机，打开即可使用。
        </Text>
      </View>

      <View className={styles.card}>
        <Text className={styles.title}>主要功能</Text>
        {FEATURES.map((item) => (
          <View key={item} className={styles.featureRow}>
            <View className={styles.dot} />
            <Text className={styles.featureText}>{item}</Text>
          </View>
        ))}
      </View>

      <View className={styles.card}>
        <Text className={styles.title}>数据说明</Text>
        <Text className={styles.paragraph}>
          备忘与计算历史都保存在本机 Storage 中，不涉及账号登录、云服务或任何费用。卸载小程序或清除小程序数据后，本地记录将无法恢复，请自行留意重要内容。
        </Text>
      </View>

      <Text className={styles.footer}>个人备忘 · 本地记录工具</Text>
    </View>
  )
}
