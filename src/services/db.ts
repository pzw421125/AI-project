import Taro from '@tarojs/taro'
import { DB } from '@/types'
import { createSeedData } from '@/data/seed'
import { decryptText, deriveKey, encryptText, generateSalt } from './crypto'

const DB_KEY = 'personal_memo_db_v1'
const DB_VERSION = 4

/** 加密后写入 Storage 的结构 */
interface EncryptedPayload {
  enc: true
  version: number
  salt: string
  iv: string
  data: string
}

let cache: DB | null = null
// 解锁后驻留内存的会话密钥（只存在于本次运行，不落盘）
let sessionKey: string | null = null
let sessionSalt: string | null = null

const createEmptyDB = (): DB => ({
  version: DB_VERSION,
  memos: [],
  calcHistory: [],
  scoreSessions: [],
  images: []
})

const readStorage = (): unknown => {
  try {
    const raw = Taro.getStorageSync(DB_KEY)
    if (!raw) return null
    return typeof raw === 'string' ? JSON.parse(raw) : raw
  } catch (error) {
    console.error('[DB] 读取本地数据失败', error)
    return null
  }
}

const writeStorage = (value: unknown): void => {
  Taro.setStorageSync(DB_KEY, JSON.stringify(value))
}

const isEncryptedPayload = (value: unknown): value is EncryptedPayload => {
  if (!value || typeof value !== 'object') return false
  const payload = value as EncryptedPayload
  return (
    payload.enc === true &&
    typeof payload.salt === 'string' &&
    typeof payload.iv === 'string' &&
    typeof payload.data === 'string'
  )
}

const normalizeDB = (parsed: Partial<DB> | null): DB | null => {
  if (!parsed || !Array.isArray(parsed.memos)) return null
  return {
    version: DB_VERSION,
    memos: parsed.memos,
    calcHistory: Array.isArray(parsed.calcHistory) ? parsed.calcHistory : [],
    scoreSessions: Array.isArray(parsed.scoreSessions) ? parsed.scoreSessions : [],
    images: Array.isArray(parsed.images) ? parsed.images : []
  }
}

/** 是否已开启主密码加密 */
export function isEncryptionEnabled(): boolean {
  return isEncryptedPayload(readStorage())
}

/** 当前是否处于已解锁（可读写）状态 */
export function isUnlocked(): boolean {
  return !isEncryptionEnabled() || !!sessionKey
}

/** 用主密码解密并载入数据，返回是否成功 */
export function unlockWithPassword(password: string): boolean {
  const stored = readStorage()
  if (!isEncryptedPayload(stored)) return true
  try {
    const key = deriveKey(password, stored.salt)
    const plain = decryptText(stored.data, stored.iv, key)
    const db = plain ? normalizeDB(JSON.parse(plain)) : null
    if (!db) return false
    cache = db
    sessionKey = key
    sessionSalt = stored.salt
    return true
  } catch (error) {
    return false
  }
}

/** 开启主密码：将当前明文数据加密后写回 */
export function enableEncryption(password: string): void {
  const db = getDB()
  const salt = generateSalt()
  const key = deriveKey(password, salt)
  const { iv, data } = encryptText(JSON.stringify(db), key)
  sessionKey = key
  sessionSalt = salt
  cache = db
  writeStorage({ enc: true, version: DB_VERSION, salt, iv, data })
}

/** 关闭主密码：校验通过后以明文写回 */
export function disableEncryption(password: string): boolean {
  const stored = readStorage()
  if (!isEncryptedPayload(stored)) return true
  try {
    const key = deriveKey(password, stored.salt)
    const plain = decryptText(stored.data, stored.iv, key)
    const db = plain ? normalizeDB(JSON.parse(plain)) : null
    if (!db) return false
    cache = db
    sessionKey = null
    sessionSalt = null
    writeStorage(db)
    return true
  } catch (error) {
    return false
  }
}

/** 修改主密码：用旧密码解密，再用新密码重新加密 */
export function changeMasterPassword(oldPassword: string, newPassword: string): boolean {
  const stored = readStorage()
  if (!isEncryptedPayload(stored)) return false
  try {
    const oldKey = deriveKey(oldPassword, stored.salt)
    const plain = decryptText(stored.data, stored.iv, oldKey)
    const db = plain ? normalizeDB(JSON.parse(plain)) : null
    if (!db) return false
    const salt = generateSalt()
    const key = deriveKey(newPassword, salt)
    const { iv, data } = encryptText(JSON.stringify(db), key)
    cache = db
    sessionKey = key
    sessionSalt = salt
    writeStorage({ enc: true, version: DB_VERSION, salt, iv, data })
    return true
  } catch (error) {
    return false
  }
}

/** 彻底删除本地数据（忘记密码时使用） */
export function wipeAllData(): void {
  cache = null
  sessionKey = null
  sessionSalt = null
  try {
    Taro.removeStorageSync(DB_KEY)
  } catch (error) {
    console.error('[DB] 清空本地数据失败', error)
  }
}

/** 清空后以空数据重新开始（不写入演示数据） */
export function startEmptyDB(): DB {
  cache = createEmptyDB()
  sessionKey = null
  sessionSalt = null
  writeStorage(cache)
  return cache
}

export function saveDB(): void {
  if (!cache) return
  try {
    if (sessionKey && sessionSalt) {
      const { iv, data } = encryptText(JSON.stringify(cache), sessionKey)
      writeStorage({ enc: true, version: DB_VERSION, salt: sessionSalt, iv, data })
      return
    }
    // 已开启加密但未解锁时，禁止把明文写回本地
    if (isEncryptedPayload(readStorage())) return
    writeStorage(cache)
  } catch (error) {
    console.error('[DB] 写入本地数据失败', error)
  }
}

export function getDB(): DB {
  if (cache) return cache
  const stored = readStorage()
  if (isEncryptedPayload(stored)) {
    // 未解锁：返回空数据，页面会在启动时被引导到解锁页
    return createEmptyDB()
  }
  const db = normalizeDB(stored as Partial<DB> | null)
  if (db) {
    cache = db
  } else {
    cache = createSeedData()
    saveDB()
  }
  return cache
}

export function resetDB(): DB {
  cache = createSeedData()
  saveDB()
  console.info('[DB] 演示数据已重置')
  return cache
}

/**
 * 模拟轻微延迟后执行读写，并持久化
 */
export async function withDelay<T>(executor: () => T, ms = 120): Promise<T> {
  await new Promise<void>((resolve) => setTimeout(resolve, ms))
  const result = executor()
  saveDB()
  return result
}
