import React, { useState } from 'react'
import { View, Text, Image } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'
import { fetchImages } from '@/services/api'
import { ImageItem } from '@/types'
import { MAX_IMAGE_COUNT } from '@/config/constants'
import { isEncryptionEnabled, isUnlocked } from '@/services/db'
import { pickAndSaveImages, removeImageFile, saveImageToAlbum, shareImage } from '@/services/photos'
import EmptyState from '@/components/EmptyState'
import styles from './index.module.scss'

const formatTime = (timestamp: number): string => {
  const date = new Date(timestamp)
  const pad = (value: number): string => (value < 10 ? `0${value}` : `${value}`)
  return `${date.getMonth() + 1}/${date.getDate()} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export default function PhotosPage() {
  const [images, setImages] = useState<ImageItem[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)

  const load = async () => {
    if (isEncryptionEnabled() && !isUnlocked()) {
      Taro.reLaunch({ url: '/pages/unlock/index' })
      return
    }
    try {
      setImages(await fetchImages())
    } catch (error) {
      console.error('[Photos] 加载失败', error)
      Taro.showToast({ title: '加载失败，请重试', icon: 'none' })
    } finally {
      setLoading(false)
    }
  }

  useDidShow(() => {
    load()
  })

  const remaining = MAX_IMAGE_COUNT - images.length

  const handleAdd = async () => {
    if (busy) return
    if (remaining <= 0) {
      Taro.showToast({ title: `最多保存 ${MAX_IMAGE_COUNT} 张`, icon: 'none' })
      return
    }
    setBusy(true)
    try {
      const added = await pickAndSaveImages(remaining)
      if (added.length) {
        setImages(added)
        Taro.showToast({ title: `已添加 ${added.length} 张`, icon: 'none' })
      }
    } catch (error) {
      const message = (error as { errMsg?: string })?.errMsg || ''
      if (message.indexOf('cancel') === -1) {
        console.error('[Photos] 添加失败', error)
        Taro.showToast({ title: '添加失败，请重试', icon: 'none' })
      }
    } finally {
      setBusy(false)
    }
  }

  const handlePreview = (current: string) => {
    Taro.previewImage({ current, urls: images.map((item) => item.path) })
  }

  const handleShare = async (path: string) => {
    try {
      await shareImage(path)
    } catch (error) {
      const message = (error as { errMsg?: string })?.errMsg || ''
      if (message.indexOf('cancel') === -1) {
        console.error('[Photos] 分享失败', error)
        Taro.showToast({ title: '分享失败，请重试', icon: 'none' })
      }
    }
  }

  const handleDelete = async (item: ImageItem) => {
    const res = await Taro.showModal({
      title: '删除图片',
      content: '删除后无法恢复，确定删除这张图片吗？',
      confirmText: '删除',
      confirmColor: '#f04438'
    })
    if (!res.confirm) return
    try {
      await removeImageFile(item)
      setImages(await fetchImages())
      Taro.showToast({ title: '已删除', icon: 'none' })
    } catch (error) {
      console.error('[Photos] 删除失败', error)
      Taro.showToast({ title: '删除失败，请重试', icon: 'none' })
    }
  }

  const handleSaveAll = async () => {
    if (!images.length || busy) return
    setBusy(true)
    try {
      for (const item of images) {
        // 逐张保存，确保用户在真机上能看到授权弹窗
        await saveImageToAlbum(item.path)
      }
      Taro.showToast({ title: '已保存到相册', icon: 'success' })
    } catch (error) {
      const message = (error as { errMsg?: string })?.errMsg || ''
      if (message.indexOf('auth') > -1 || message.indexOf('deny') > -1) {
        const res = await Taro.showModal({
          title: '需要相册权限',
          content: '请允许「保存到相册」后再试。',
          confirmText: '去设置'
        })
        if (res.confirm) Taro.openSetting()
      } else {
        console.error('[Photos] 保存到相册失败', error)
        Taro.showToast({ title: '保存失败，请重试', icon: 'none' })
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <View className={styles.page}>
      <View className={styles.tipCard}>
        <Text className={styles.tipTitle}>图片只保存在本机</Text>
        <Text className={styles.tipText}>
          不会上传云端。删除小程序、清理微信缓存或更换手机后图片会丢失，重要照片请及时保存到相册或转发给好友。
        </Text>
        <Text className={styles.tipCount}>
          已保存 {images.length} / {MAX_IMAGE_COUNT} 张
        </Text>
      </View>

      <View className={styles.toolbar}>
        <View
          className={`${styles.addBtn} ${remaining <= 0 ? styles.addBtnDisabled : ''}`}
          onClick={handleAdd}
        >
          <Text className={styles.addBtnText}>
            {remaining > 0 ? `＋ 添加图片（还可 ${remaining} 张）` : `已达 ${MAX_IMAGE_COUNT} 张上限`}
          </Text>
        </View>
        {images.length > 0 ? (
          <View className={styles.exportBtn} onClick={handleSaveAll}>
            <Text className={styles.exportBtnText}>全部保存到相册</Text>
          </View>
        ) : null}
      </View>

      {loading ? (
        <View className={styles.loading}>加载中...</View>
      ) : images.length === 0 ? (
        <EmptyState title="图片夹是空的" desc={`点上方「添加图片」，最多保存 ${MAX_IMAGE_COUNT} 张`} />
      ) : (
        <View className={styles.grid}>
          {images.map((item) => (
            <View key={item.id} className={styles.photoCard}>
              <Image
                className={styles.photo}
                src={item.path}
                mode="aspectFill"
                onClick={() => handlePreview(item.path)}
              />
              <View className={styles.photoBar}>
                <Text className={styles.photoTime}>{formatTime(item.createdAt)}</Text>
                <View className={styles.photoActions}>
                  <View className={styles.photoAction} onClick={() => handleShare(item.path)}>
                    <Text className={styles.photoActionText}>转发</Text>
                  </View>
                  <View
                    className={`${styles.photoAction} ${styles.photoActionDanger}`}
                    onClick={() => handleDelete(item)}
                  >
                    <Text className={`${styles.photoActionText} ${styles.photoActionTextDanger}`}>
                      删除
                    </Text>
                  </View>
                </View>
              </View>
            </View>
          ))}
        </View>
      )}
    </View>
  )
}
