import Taro from '@tarojs/taro'
import { ImageItem } from '@/types'
import { MAX_IMAGE_COUNT } from '@/config/constants'
import { addImages, deleteImage } from './api'

// 图片保存在小程序用户目录，卸载/清缓存后会丢失
const USER_DATA_PATH = Taro.env.USER_DATA_PATH || ''
const PHOTO_DIR = `${USER_DATA_PATH}/photos`

const genImageId = (): string =>
  `img_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

const ensurePhotoDir = (): void => {
  const fs = Taro.getFileSystemManager()
  try {
    fs.accessSync(PHOTO_DIR)
  } catch (error) {
    try {
      fs.mkdirSync(PHOTO_DIR, true)
    } catch (mkdirError) {
      console.error('[Photos] 创建图片目录失败', mkdirError)
      throw new Error('无法创建图片目录')
    }
  }
}

/**
 * 让用户选择图片并转存到本地永久目录，随后写入图片夹
 * @param remaining 还能添加的张数
 */
export async function pickAndSaveImages(remaining: number): Promise<ImageItem[]> {
  const count = Math.max(0, Math.min(remaining, MAX_IMAGE_COUNT))
  if (count <= 0) return []

  const res = await Taro.chooseMedia({
    count,
    mediaType: ['image'],
    sizeType: ['compressed'],
    sourceType: ['album', 'camera']
  })
  const files = res.tempFiles || []
  if (!files.length) return []

  ensurePhotoDir()
  const fs = Taro.getFileSystemManager()
  const items: ImageItem[] = []

  files.forEach((file, index) => {
    const id = genImageId()
    const match = /\.([a-zA-Z0-9]+)$/.exec(file.tempFilePath)
    const ext = match ? match[1].toLowerCase() : 'jpg'
    const target = `${PHOTO_DIR}/${id}.${ext}`
    try {
      try {
        fs.saveFileSync(file.tempFilePath, target)
      } catch (saveError) {
        // 部分机型 saveFileSync 失败时用 copyFileSync 兜底
        fs.copyFileSync(file.tempFilePath, target)
      }
      items.push({ id, path: target, createdAt: Date.now() + index })
    } catch (error) {
      console.error('[Photos] 保存图片失败', error)
    }
  })

  if (!items.length) throw new Error('图片保存失败')
  return addImages(items)
}

/** 删除图片：先删文件，再删记录 */
export async function removeImageFile(item: ImageItem): Promise<void> {
  try {
    Taro.getFileSystemManager().unlinkSync(item.path)
  } catch (error) {
    console.warn('[Photos] 删除文件失败（可能已不存在）', error)
  }
  await deleteImage(item.id)
}

/** 分享图片到微信聊天（需在用户点击事件中调用） */
export async function shareImage(path: string): Promise<void> {
  await Taro.showShareImageMenu({ path })
}

/** 保存单张图片到系统相册 */
export async function saveImageToAlbum(path: string): Promise<void> {
  await Taro.saveImageToPhotosAlbum({ filePath: path })
}
