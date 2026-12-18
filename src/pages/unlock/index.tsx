import React, { useState } from 'react'
import { View, Text, Input } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'
import { isEncryptionEnabled, isUnlocked, startEmptyDB, unlockWithPassword, wipeAllData } from '@/services/db'
import { APP_NAME, APP_SLOGAN } from '@/config/constants'
import styles from './index.module.scss'

export default function UnlockPage() {
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [ready, setReady] = useState(false)

  useDidShow(() => {
    if (!isEncryptionEnabled() || isUnlocked()) {
      Taro.switchTab({ url: '/pages/home/index' })
      return
    }
    setReady(true)
  })

  const handleUnlock = async () => {
    if (busy) return
    if (!password) {
      Taro.showToast({ title: '请输入主密码', icon: 'none' })
      return
    }
    setBusy(true)
    // 让按钮的 loading 状态先渲染，再做同步解密
    await new Promise<void>((resolve) => setTimeout(resolve, 30))
    const ok = unlockWithPassword(password)
    setBusy(false)
    if (!ok) {
      setPassword('')
      Taro.showToast({ title: '主密码不正确', icon: 'none' })
      return
    }
    Taro.switchTab({ url: '/pages/home/index' })
  }

  const handleForgot = async () => {
    const res = await Taro.showModal({
      title: '忘记主密码',
      content:
        '主密码没有找回或重置的办法。继续将清空本机所有备忘与计算记录，且无法恢复。确定要清空吗？',
      confirmText: '清空数据',
      confirmColor: '#f04438'
    })
    if (!res.confirm) return
    wipeAllData()
    startEmptyDB()
    Taro.showToast({ title: '已清空本地数据', icon: 'none' })
    setTimeout(() => Taro.switchTab({ url: '/pages/home/index' }), 600)
  }

  if (!ready) {
    return <View className={styles.page} />
  }

  return (
    <View className={styles.page}>
      <View className={styles.logo}>
        <Text className={styles.logoText}>记</Text>
      </View>
      <Text className={styles.title}>{APP_NAME}</Text>
      <Text className={styles.subtitle}>{APP_SLOGAN}</Text>

      <View className={styles.card}>
        <Text className={styles.label}>主密码</Text>
        <Input
          className={styles.input}
          value={password}
          password
          maxlength={32}
          placeholder="请输入主密码解锁"
          placeholderStyle="color: #c9cdd4"
          confirmType="done"
          onInput={(event) => setPassword(event.detail.value)}
          onConfirm={handleUnlock}
        />
        <View className={`${styles.button} ${busy ? styles.buttonDisabled : ''}`} onClick={handleUnlock}>
          <Text className={styles.buttonText}>{busy ? '解锁中...' : '解锁'}</Text>
        </View>
        <Text className={styles.forgot} onClick={handleForgot}>
          忘记主密码？
        </Text>
      </View>

      <Text className={styles.tip}>数据使用 AES 加密后仅保存在本机，不会上传云端。</Text>
    </View>
  )
}
