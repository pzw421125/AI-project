import React, { useState } from 'react'
import { View, Text, Input } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'
import {
  changeMasterPassword,
  disableEncryption,
  enableEncryption,
  getDB,
  isEncryptionEnabled,
  isUnlocked
} from '@/services/db'
import { applyBackup, createBackupText, parseBackupText, RestoreMode } from '@/services/backup'
import styles from './index.module.scss'

type PasswordMode = 'idle' | 'set' | 'change' | 'disable'

const MODE_TITLE: Record<Exclude<PasswordMode, 'idle'>, string> = {
  set: '开启主密码',
  change: '修改主密码',
  disable: '关闭主密码'
}

export default function SecurityPage() {
  const [enabled, setEnabled] = useState(false)
  const [mode, setMode] = useState<PasswordMode>('idle')
  const [currentPwd, setCurrentPwd] = useState('')
  const [newPwd, setNewPwd] = useState('')
  const [confirmPwd, setConfirmPwd] = useState('')
  const [busy, setBusy] = useState(false)
  const [memoCount, setMemoCount] = useState(0)
  const [calcCount, setCalcCount] = useState(0)
  const [scoreCount, setScoreCount] = useState(0)

  const refresh = () => {
    setEnabled(isEncryptionEnabled())
    const db = getDB()
    setMemoCount(db.memos.length)
    setCalcCount(db.calcHistory.length)
    setScoreCount(db.scoreSessions.length)
  }

  useDidShow(() => {
    if (isEncryptionEnabled() && !isUnlocked()) {
      Taro.reLaunch({ url: '/pages/unlock/index' })
      return
    }
    refresh()
  })

  const resetForm = () => {
    setCurrentPwd('')
    setNewPwd('')
    setConfirmPwd('')
  }

  const openMode = (next: Exclude<PasswordMode, 'idle'>) => {
    resetForm()
    setMode(next)
  }

  const closeMode = () => {
    resetForm()
    setMode('idle')
  }

  const validateNewPassword = (): boolean => {
    if (newPwd.length < 6) {
      Taro.showToast({ title: '主密码至少 6 位', icon: 'none' })
      return false
    }
    if (newPwd !== confirmPwd) {
      Taro.showToast({ title: '两次输入的新密码不一致', icon: 'none' })
      return false
    }
    return true
  }

  const handleSubmit = async () => {
    if (busy) return
    if (mode === 'set') {
      if (!validateNewPassword()) return
      setBusy(true)
      await new Promise<void>((resolve) => setTimeout(resolve, 30))
      try {
        enableEncryption(newPwd)
        closeMode()
        refresh()
        Taro.showToast({ title: '主密码已开启', icon: 'success' })
      } finally {
        setBusy(false)
      }
      return
    }

    if (!currentPwd) {
      Taro.showToast({ title: '请输入当前主密码', icon: 'none' })
      return
    }

    if (mode === 'change') {
      if (!validateNewPassword()) return
      setBusy(true)
      await new Promise<void>((resolve) => setTimeout(resolve, 30))
      try {
        const ok = changeMasterPassword(currentPwd, newPwd)
        if (!ok) {
          Taro.showToast({ title: '当前主密码不正确', icon: 'none' })
          return
        }
        closeMode()
        refresh()
        Taro.showToast({ title: '主密码已修改', icon: 'success' })
      } finally {
        setBusy(false)
      }
      return
    }

    if (mode === 'disable') {
      const res = await Taro.showModal({
        title: '关闭主密码',
        content: '关闭后，本机数据将以明文保存，其他人拿到设备或缓存即可查看。确定关闭吗？',
        confirmText: '关闭',
        confirmColor: '#f04438'
      })
      if (!res.confirm) return
      setBusy(true)
      await new Promise<void>((resolve) => setTimeout(resolve, 30))
      try {
        const ok = disableEncryption(currentPwd)
        if (!ok) {
          Taro.showToast({ title: '主密码不正确', icon: 'none' })
          return
        }
        closeMode()
        refresh()
        Taro.showToast({ title: '主密码已关闭', icon: 'success' })
      } finally {
        setBusy(false)
      }
    }
  }

  const handleExport = async () => {
    const res = await Taro.showModal({
      title: '导出备份',
      content: '备份是明文 JSON（包含全部备忘内容），将复制到剪贴板，请勿发送给不可信的人。是否继续？',
      confirmText: '复制备份'
    })
    if (!res.confirm) return
    try {
      const text = createBackupText()
      await Taro.setClipboardData({ data: text })
      Taro.showToast({ title: `已复制 ${text.length} 字符`, icon: 'none' })
    } catch (error) {
      console.error('[Security] 导出失败', error)
      Taro.showToast({ title: '导出失败，请重试', icon: 'none' })
    }
  }

  const handleImport = async () => {
    let text = ''
    try {
      const res = await Taro.getClipboardData()
      text = res.data
    } catch (error) {
      Taro.showToast({ title: '读取剪贴板失败', icon: 'none' })
      return
    }

    let payload
    try {
      payload = parseBackupText(text)
    } catch (error) {
      const message = (error as Error).message || '备份格式不正确'
      Taro.showModal({ title: '无法导入', content: message, showCancel: false })
      return
    }

    let restoreMode: RestoreMode = 'replace'
    try {
      const action = await Taro.showActionSheet({ itemList: ['覆盖本地数据', '与本地数据合并'] })
      restoreMode = action.tapIndex === 1 ? 'merge' : 'replace'
    } catch (error) {
      return
    }

    const summary = `备份包含 ${payload.memos.length} 条备忘、${payload.calcHistory.length} 条计算记录、${payload.scoreSessions.length} 场游戏`
    if (restoreMode === 'replace') {
      const res = await Taro.showModal({
        title: '覆盖本地数据',
        content: `${summary}。覆盖后当前数据会被替换且不可恢复，确定继续吗？`,
        confirmText: '覆盖',
        confirmColor: '#f04438'
      })
      if (!res.confirm) return
    }

    try {
      const result = applyBackup(payload, restoreMode)
      refresh()
      Taro.showToast({ title: `已导入 ${result.memos} 条备忘`, icon: 'none' })
    } catch (error) {
      console.error('[Security] 导入失败', error)
      Taro.showToast({ title: '导入失败，请重试', icon: 'none' })
    }
  }

  return (
    <View className={styles.page}>
      <View className={styles.card}>
        <View className={styles.cardHeader}>
          <Text className={styles.cardTitle}>主密码</Text>
          <Text className={`${styles.badge} ${enabled ? styles.badgeOn : styles.badgeOff}`}>
            {enabled ? '已开启' : '未开启'}
          </Text>
        </View>
        <Text className={styles.desc}>
          开启后，本地数据使用 AES-256 加密保存，每次启动小程序需要输入主密码。密码只存在于你的记忆中，忘记后无法找回。
        </Text>

        {mode === 'idle' ? (
          <View className={styles.actionRow}>
            {enabled ? (
              <View className={styles.actionGroup}>
                <View className={styles.primaryBtn} onClick={() => openMode('change')}>
                  <Text className={styles.primaryBtnText}>修改主密码</Text>
                </View>
                <View className={styles.ghostBtn} onClick={() => openMode('disable')}>
                  <Text className={styles.ghostBtnText}>关闭主密码</Text>
                </View>
              </View>
            ) : (
              <View className={styles.primaryBtn} onClick={() => openMode('set')}>
                <Text className={styles.primaryBtnText}>开启主密码</Text>
              </View>
            )}
          </View>
        ) : (
          <View className={styles.form}>
            <Text className={styles.formTitle}>{MODE_TITLE[mode]}</Text>
            {mode !== 'set' ? (
              <Input
                className={styles.input}
                value={currentPwd}
                password
                maxlength={32}
                placeholder="当前主密码"
                placeholderStyle="color: #c9cdd4"
                onInput={(event) => setCurrentPwd(event.detail.value)}
              />
            ) : null}
            {mode !== 'disable' ? (
              <Input
                className={styles.input}
                value={newPwd}
                password
                maxlength={32}
                placeholder="新主密码（至少 6 位）"
                placeholderStyle="color: #c9cdd4"
                onInput={(event) => setNewPwd(event.detail.value)}
              />
            ) : null}
            {mode !== 'disable' ? (
              <Input
                className={styles.input}
                value={confirmPwd}
                password
                maxlength={32}
                placeholder="再次输入新主密码"
                placeholderStyle="color: #c9cdd4"
                onInput={(event) => setConfirmPwd(event.detail.value)}
              />
            ) : null}
            <View className={styles.formBtns}>
              <View className={styles.cancelBtn} onClick={closeMode}>
                <Text className={styles.cancelBtnText}>取消</Text>
              </View>
              <View
                className={`${styles.primaryBtn} ${styles.formSubmit} ${busy ? styles.btnDisabled : ''}`}
                onClick={handleSubmit}
              >
                <Text className={styles.primaryBtnText}>{busy ? '处理中...' : '确认'}</Text>
              </View>
            </View>
          </View>
        )}
      </View>

      <View className={styles.card}>
        <Text className={styles.cardTitle}>备份与恢复</Text>
        <Text className={styles.desc}>
          导出会把全部数据复制到剪贴板（明文 JSON），建议粘贴到只有自己能访问的文档里保存；导入可从剪贴板还原，并选择覆盖或合并。
        </Text>
        <View className={styles.meta}>
          <Text className={styles.metaText}>当前 {memoCount} 条备忘</Text>
          <Text className={styles.metaDot}>·</Text>
          <Text className={styles.metaText}>{calcCount} 条计算记录</Text>
          <Text className={styles.metaDot}>·</Text>
          <Text className={styles.metaText}>{scoreCount} 场游戏</Text>
        </View>
        <View className={styles.actionGroup}>
          <View className={styles.primaryBtn} onClick={handleExport}>
            <Text className={styles.primaryBtnText}>导出备份</Text>
          </View>
          <View className={styles.ghostBtn} onClick={handleImport}>
            <Text className={styles.ghostBtnText}>从剪贴板导入</Text>
          </View>
        </View>
      </View>

      <View className={styles.noteCard}>
        <Text className={styles.noteTitle}>安全提示</Text>
        <Text className={styles.noteText}>
          主密码与加密数据都只在本机处理。清除小程序缓存、卸载微信会导致数据丢失，重要内容请定期导出备份。
        </Text>
      </View>
    </View>
  )
}
