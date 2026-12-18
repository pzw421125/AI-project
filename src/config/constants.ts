export const APP_NAME = '个人备忘'

export const APP_SLOGAN = '轻量记录 · 本地保存'

export const APP_VERSION = '1.0.0'

/** 图片夹最多保存的图片数量 */
export const MAX_IMAGE_COUNT = 9

export const TAG_TINTS = ['blue', 'orange', 'green', 'purple'] as const

export type TagTint = (typeof TAG_TINTS)[number]

export const tagTintOf = (tag: string): TagTint => {
  let hash = 0
  for (let i = 0; i < tag.length; i += 1) {
    hash = (hash * 31 + tag.charCodeAt(i)) % 997
  }
  return TAG_TINTS[hash % TAG_TINTS.length]
}
