import React, { useState } from 'react'
import { View, Text, Input, Textarea, Switch, Picker } from '@tarojs/components'
import Taro, { useRouter } from '@tarojs/taro'
import dayjs from 'dayjs'
import { createMemo, fetchMemoById, updateMemo } from '@/services/api'
import { parseTags, tagText } from '@/utils/memo'
import { tagTintOf } from '@/config/constants'
import classnames from 'classnames'
import styles from './index.module.scss'

export default function MemoEditPage() {
  const router = useRouter()
  const editId = router.params.id || ''
  const presetDate = router.params.date || ''
  const isEdit = !!editId

  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [tagsText, setTagsText] = useState('')
  const [pinned, setPinned] = useState(false)
  const [remindOn, setRemindOn] = useState(!!presetDate)
  const [remindDate, setRemindDate] = useState(presetDate || dayjs().format('YYYY-MM-DD'))
  const [remindTime, setRemindTime] = useState('09:00')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  React.useEffect(() => {
    const init = async () => {
      try {
        if (isEdit) {
          const memo = await fetchMemoById(editId)
          if (!memo) {
            Taro.showToast({ title: '备忘不存在', icon: 'none' })
            return
          }
          setTitle(memo.title)
          setContent(memo.content)
          setTagsText(tagText(memo.tags))
          setPinned(memo.pinned)
          if (memo.remindAt) {
            setRemindOn(true)
            setRemindDate(dayjs(memo.remindAt).format('YYYY-MM-DD'))
            setRemindTime(dayjs(memo.remindAt).format('HH:mm'))
          }
          Taro.setNavigationBarTitle({ title: '编辑备忘' })
        } else {
          Taro.setNavigationBarTitle({ title: '新建备忘' })
        }
      } catch (error) {
        console.error('[MemoEdit] 加载失败', error)
        Taro.showToast({ title: '加载失败，请重试', icon: 'none' })
      } finally {
        setLoading(false)
      }
    }
    init()
  }, [editId, isEdit])

  const tags = parseTags(tagsText)

  const handleSave = async () => {
    if (saving) return
    if (!title.trim()) {
      Taro.showToast({ title: '请填写标题', icon: 'none' })
      return
    }
    setSaving(true)
    try {
      const payload = {
        title,
        content,
        tags,
        pinned,
        remindAt: remindOn ? dayjs(`${remindDate} ${remindTime}`).valueOf() : undefined
      }
      if (isEdit) {
        await updateMemo(editId, payload)
      } else {
        await createMemo(payload)
      }
      Taro.showToast({ title: '已保存', icon: 'success' })
      setTimeout(() => Taro.navigateBack(), 400)
    } catch (error) {
      console.error('[MemoEdit] 保存失败', error)
      Taro.showToast({ title: '保存失败，请重试', icon: 'none' })
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return <View className={styles.loading}>加载中...</View>
  }

  return (
    <View className={styles.page}>
      <View className={styles.card}>
        <Text className={styles.label}>
          标题<Text className={styles.required}>*</Text>
        </Text>
        <Input
          className={styles.titleInput}
          value={title}
          maxlength={40}
          placeholder="写下一个标题"
          placeholderStyle="color: #c9cdd4"
          onInput={(event) => setTitle(event.detail.value)}
        />
        <Text className={styles.counter}>{title.length}/40</Text>
      </View>

      <View className={styles.card}>
        <Text className={styles.label}>正文</Text>
        <Textarea
          className={styles.textarea}
          value={content}
          maxlength={2000}
          placeholder="记录想法、清单或待办细节..."
          placeholderStyle="color: #c9cdd4; font-size: 26rpx"
          onInput={(event) => setContent(event.detail.value)}
        />
        <Text className={styles.counter}>{content.length}/2000</Text>
      </View>

      <View className={styles.card}>
        <Text className={styles.label}>标签</Text>
        <Input
          className={styles.tagInput}
          value={tagsText}
          maxlength={60}
          placeholder="多个标签用逗号分隔，如：工作，生活"
          placeholderStyle="color: #c9cdd4"
          onInput={(event) => setTagsText(event.detail.value)}
        />
        <Text className={styles.hint}>最多保留 8 个标签</Text>
        {tags.length > 0 ? (
          <View className={styles.tagRow}>
            {tags.map((tag) => {
              const tint = tagTintOf(tag)
              return (
                <Text key={tag} className={classnames(styles.tag, styles[tint])}>
                  {tag}
                </Text>
              )
            })}
          </View>
        ) : null}
      </View>

      <View className={styles.card}>
        <View className={styles.switchRow}>
          <View>
            <Text className={styles.switchLabel}>置顶备忘</Text>
            <Text className={styles.switchDesc}>置顶后会排在列表最前面</Text>
          </View>
          <Switch checked={pinned} color="#2f6bff" onChange={(event) => setPinned(event.detail.value)} />
        </View>
      </View>

      <View className={styles.card}>
        <View className={styles.switchRow}>
          <View>
            <Text className={styles.switchLabel}>备忘时间</Text>
            <Text className={styles.switchDesc}>设置后可在日历里按天查看，过期会自动标记</Text>
          </View>
          <Switch checked={remindOn} color="#2f6bff" onChange={(event) => setRemindOn(event.detail.value)} />
        </View>

        {remindOn ? (
          <View className={styles.timeRow}>
            <Picker
              className={styles.timePickerWrap}
              mode="date"
              value={remindDate}
              start="2020-01-01"
              end="2035-12-31"
              onChange={(event) => setRemindDate(event.detail.value)}
            >
              <View className={styles.timePicker}>
                <Text className={styles.timeValue}>{remindDate}</Text>
                <Text className={styles.timeArrow}>选日期</Text>
              </View>
            </Picker>
            <Picker
              className={styles.timePickerWrap}
              mode="time"
              value={remindTime}
              onChange={(event) => setRemindTime(event.detail.value)}
            >
              <View className={styles.timePicker}>
                <Text className={styles.timeValue}>{remindTime}</Text>
                <Text className={styles.timeArrow}>选时间</Text>
              </View>
            </Picker>
          </View>
        ) : null}
      </View>

      <View className={styles.footer}>
        <View className={styles.cancelBtn} onClick={() => Taro.navigateBack()}>
          <Text className={styles.cancelText}>取消</Text>
        </View>
        <View className={`${styles.saveBtn} ${saving ? styles.saveDisabled : ''}`} onClick={handleSave}>
          <Text className={styles.saveText}>{saving ? '保存中...' : '保存'}</Text>
        </View>
      </View>
    </View>
  )
}
